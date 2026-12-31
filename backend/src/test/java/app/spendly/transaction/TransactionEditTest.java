package app.spendly.transaction;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

/** Editing transactions, and listing them by day. */
class TransactionEditTest extends TransactionTestSupport {

    java.net.http.HttpResponse<String> put(Person person, String id, String body) throws Exception {
        return method("PUT", "/api/v1/transactions/" + id, body, person.auth());
    }

    static String edit(String type, String amount, String categoryId, String accountId, String localDate, long version) {
        return json(UUID.randomUUID().toString(), type, amount, categoryId, accountId, localDate,
                ",\"version\":" + version);
    }

    JsonNode saved(Person person, String type, String amount, String category, String account, String date)
            throws Exception {
        var response = create(person, json(UUID.randomUUID().toString(), type, amount, category, account, date, ""));
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        return body(response);
    }

    JsonNode page(Person person, String query) throws Exception {
        var response = get("/api/v1/transactions" + query, person.auth());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return body(response);
    }

    static ArrayList<String> ids(JsonNode page) {
        var ids = new ArrayList<String>();
        for (var item : page.path("items")) ids.add(item.path("id").asString());
        return ids;
    }

    @Test
    void editingChangesAmountAndBalance() throws Exception {
        var person = register();
        var food = categoryId(person, "Food", "expense");
        var cash = accountId(person, "cash");
        var id = expense(person, "250").path("id").asString();

        var response = put(person, id, edit("expense", "300", food, cash, today(), 0));

        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        assertThat(body(response).path("amount").asString()).isEqualTo("300.00");
        assertThat(body(response).path("version").asLong()).isEqualTo(1);
        assertThat(balance(person, cash)).isEqualTo("-300.00");
    }

    @Test
    void aStaleVersionGives409() throws Exception {
        var person = register();
        var food = categoryId(person, "Food", "expense");
        var cash = accountId(person, "cash");
        var id = expense(person, "250").path("id").asString();
        assertThat(put(person, id, edit("expense", "300", food, cash, today(), 0)).statusCode()).isEqualTo(200);

        expectCode(put(person, id, edit("expense", "400", food, cash, today(), 0)), 409, "conflict");
        assertThat(balance(person, cash)).isEqualTo("-300.00");
    }

    @Test
    void editingADeletedTransactionGives410() throws Exception {
        var person = register();
        var id = expense(person, "250").path("id").asString();
        delete(person, id);

        expectCode(put(person, id, edit("expense", "300", categoryId(person, "Food", "expense"),
                accountId(person, "cash"), today(), 1)), 410, "transaction_deleted");
    }

    @Test
    void editsAreIsolatedAndValidated() throws Exception {
        var owner = register();
        var id = expense(owner, "250").path("id").asString();
        var other = register();

        expectCode(put(other, id, edit("expense", "1", categoryId(other, "Food", "expense"), accountId(other, "cash"),
                today(), 0)), 404, "not_found");
        var refused = put(owner, id, edit("expense", "300", categoryId(owner, "Salary", "income"),
                accountId(owner, "cash"), today(), 0));
        assertThat(refused.statusCode()).isEqualTo(400);
        assertThat(balance(owner, accountId(owner, "cash"))).isEqualTo("-250.00");
    }

    @Test
    void expenseCanBecomeIncome() throws Exception {
        var person = register();
        var cash = accountId(person, "cash");
        var id = expense(person, "250").path("id").asString();

        var response = put(person, id, edit("income", "250", categoryId(person, "Salary", "income"), cash, today(), 0));

        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        assertThat(body(response).path("type").asString()).isEqualTo("income");
        assertThat(balance(person, cash)).isEqualTo("250.00");
    }

    @Test
    void movingAnExpenseToAnotherAccountMovesTheBalance() throws Exception {
        var person = register();
        var food = categoryId(person, "Food", "expense");
        var cash = accountId(person, "cash");
        var paytm = account(person, "Paytm", "wallet", "0", today());
        saved(person, "income", "250", categoryId(person, "Gifts", "income"), paytm, today());
        var lunch = saved(person, "expense", "250", food, paytm, today()).path("id").asString();
        assertThat(post("/api/v1/accounts/" + paytm + "/archive", "{}", person.auth()).statusCode()).isEqualTo(200);

        var response = put(person, lunch, edit("expense", "250", food, cash, today(), 0));

        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        assertThat(body(response).path("accountId").asString()).isEqualTo(cash);
        assertThat(balance(person, cash)).isEqualTo("-250.00");
        assertThat(balance(person, paytm)).isEqualTo("250.00");
        assertThat(body(response).path("reopenedAccounts").get(0).path("name").asString()).isEqualTo("Paytm");
    }

    @Test
    void deletingCanReopenAnArchivedAccount() throws Exception {
        var person = register();
        var paytm = account(person, "Paytm", "wallet", "0", today());
        saved(person, "income", "250", categoryId(person, "Gifts", "income"), paytm, today());
        var lunch = saved(person, "expense", "250", categoryId(person, "Food", "expense"), paytm, today());
        post("/api/v1/accounts/" + paytm + "/archive", "{}", person.auth());

        var response = delete(person, lunch.path("id").asString());

        assertThat(body(response).path("reopenedAccounts").get(0).path("name").asString()).isEqualTo("Paytm");
    }

    @Test
    void listIsNewestFirstAndPaged() throws Exception {
        var person = register();
        var food = categoryId(person, "Food", "expense");
        var cash = accountId(person, "cash");
        var today = LocalDate.parse(today());
        var oldest = saved(person, "expense", "10", food, cash, today.minusDays(2).toString()).path("id").asString();
        var middle = saved(person, "expense", "20", food, cash, today.minusDays(1).toString()).path("id").asString();
        var newest = saved(person, "expense", "30", food, cash, today.toString()).path("id").asString();

        var first = page(person, "?page=0&size=2");
        assertThat(ids(first)).containsExactly(newest, middle);
        assertThat(first.path("hasMore").asBoolean()).isTrue();
        var second = page(person, "?page=1&size=2");
        assertThat(ids(second)).containsExactly(oldest);
        assertThat(second.path("hasMore").asBoolean()).isFalse();
        assertThat(first.path("items").get(0).path("accountId").asString()).isEqualTo(cash);
    }

    @Test
    void dayTotalsCoverTheWholeDay() throws Exception {
        var person = register();
        var food = categoryId(person, "Food", "expense");
        var cash = accountId(person, "cash");
        saved(person, "expense", "250", food, cash, today());
        saved(person, "expense", "40", food, cash, today());
        saved(person, "income", "1000", categoryId(person, "Salary", "income"), cash, today());

        var totals = page(person, "?page=0&size=1").path("dayTotals");

        assertThat(totals).hasSize(1);
        assertThat(totals.get(0).path("date").asString()).isEqualTo(today());
        assertThat(totals.get(0).path("spending").asString()).isEqualTo("290.00");
        assertThat(totals.get(0).path("income").asString()).isEqualTo("1000.00");
    }

    @Test
    void deletedTransactionsLeaveTheList() throws Exception {
        var person = register();
        var kept = expense(person, "10").path("id").asString();
        var gone = expense(person, "20").path("id").asString();
        delete(person, gone);

        var list = page(person, "");
        assertThat(ids(list)).containsExactly(kept);
        assertThat(list.path("dayTotals").get(0).path("spending").asString()).isEqualTo("10.00");
    }

    @Test
    void listsAreIsolated() throws Exception {
        var owner = register();
        expense(owner, "250");
        var other = register();

        var list = page(other, "");
        assertThat(list.path("items")).isEmpty();
        assertThat(list.path("dayTotals")).isEmpty();
    }

    @Test
    void pageSizeIsCapped() throws Exception {
        var list = page(register(), "?size=1000");
        assertThat(list.path("size").asInt()).isEqualTo(100);
    }
}
