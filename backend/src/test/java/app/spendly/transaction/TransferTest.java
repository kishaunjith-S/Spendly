package app.spendly.transaction;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

/** Moving money between a person's own accounts (Phase 1 money rules: never spending). */
class TransferTest extends TransactionTestSupport {

    static String transfer(String id, String amount, String from, String to, String extra) {
        return """
                {"id":"%s","type":"transfer","amount":"%s","fromAccountId":"%s","toAccountId":"%s",
                 "occurredAt":"%sT12:00:00Z","localDate":"%s","timeZone":"Asia/Kolkata"%s}"""
                .formatted(id, amount, from, to, today(), today(), extra);
    }

    HttpResponse<String> put(Person person, String id, String body) throws Exception {
        return method("PUT", "/api/v1/transactions/" + id, body, person.auth());
    }

    JsonNode moved(Person person, String amount, String from, String to) throws Exception {
        var response = create(person, transfer(UUID.randomUUID().toString(), amount, from, to, ""));
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        return body(response);
    }

    void expectField(HttpResponse<String> response, String field) throws Exception {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(400);
        assertThat(body(response).path("errors").get(0).path("field").asString()).as(response.body()).isEqualTo(field);
    }

    @Test
    void aTransferMovesMoneyBetweenTwoAccounts() throws Exception {
        var person = register();
        var savings = account(person, "Savings", "savings", "10000", "2026-01-01");
        var cash = accountId(person, "cash");
        var saved = moved(person, "2000", savings, cash);

        assertThat(saved.path("type").asString()).isEqualTo("transfer");
        assertThat(saved.path("fromAccountId").asString()).isEqualTo(savings);
        assertThat(saved.path("toAccountId").asString()).isEqualTo(cash);
        assertThat(saved.path("categoryId").isNull()).isTrue();
        assertThat(saved.path("accountId").isNull()).isTrue();
        assertThat(balance(person, savings)).isEqualTo("8000.00");
        assertThat(balance(person, cash)).isEqualTo("2000.00");

        var again = body(get("/api/v1/transactions/" + saved.path("id").asString(), person.auth()));
        assertThat(again.path("fromAccountId").asString()).isEqualTo(savings);
        assertThat(again.path("toAccountId").asString()).isEqualTo(cash);
        var listed = body(get("/api/v1/transactions", person.auth())).path("items").get(0);
        assertThat(listed.path("fromAccountId").asString()).isEqualTo(savings);
        assertThat(listed.path("toAccountId").asString()).isEqualTo(cash);
    }

    @Test
    void aTransferIsNeverSpending() throws Exception {
        var person = register();
        var savings = account(person, "Savings", "savings", "10000", "2026-01-01");
        expense(person, "250");
        moved(person, "2000", savings, accountId(person, "cash"));

        var day = body(get("/api/v1/transactions", person.auth())).path("dayTotals").get(0);
        assertThat(day.path("spending").asString()).isEqualTo("250.00");
        assertThat(day.path("income").asString()).isEqualTo("0.00");
    }

    @Test
    void aTransferNeedsTwoDifferentAccounts() throws Exception {
        var person = register();
        var cash = accountId(person, "cash");
        expectField(create(person, transfer(UUID.randomUUID().toString(), "10", cash, cash, "")), "toAccountId");
        expectField(create(person, """
                {"id":"%s","type":"transfer","amount":"10","toAccountId":"%s",
                 "occurredAt":"%sT12:00:00Z","localDate":"%s","timeZone":"Asia/Kolkata"}"""
                .formatted(UUID.randomUUID(), cash, today(), today())), "fromAccountId");
    }

    @Test
    void aTransferHasNoCategory() throws Exception {
        var person = register();
        var savings = account(person, "Savings", "savings", "100", "2026-01-01");
        var food = categoryId(person, "Food", "expense");
        expectField(create(person, transfer(UUID.randomUUID().toString(), "10", savings, accountId(person, "cash"),
                ",\"categoryId\":\"" + food + "\"")), "categoryId");
    }

    @Test
    void anExpenseStillNeedsACategoryAndAccount() throws Exception {
        var person = register();
        var food = categoryId(person, "Food", "expense");
        var cash = accountId(person, "cash");
        expectField(create(person, """
                {"id":"%s","type":"expense","amount":"10","accountId":"%s",
                 "occurredAt":"%sT12:00:00Z","localDate":"%s","timeZone":"Asia/Kolkata"}"""
                .formatted(UUID.randomUUID(), cash, today(), today())), "categoryId");
        expectField(create(person, """
                {"id":"%s","type":"expense","amount":"10","categoryId":"%s",
                 "occurredAt":"%sT12:00:00Z","localDate":"%s","timeZone":"Asia/Kolkata"}"""
                .formatted(UUID.randomUUID(), food, today(), today())), "accountId");
    }

    @Test
    void aTransferStaysATransfer() throws Exception {
        var person = register();
        var savings = account(person, "Savings", "savings", "10000", "2026-01-01");
        var cash = accountId(person, "cash");
        var id = moved(person, "2000", savings, cash).path("id").asString();
        var food = categoryId(person, "Food", "expense");

        expectField(put(person, id, json(id, "expense", "2000", food, cash, today(), ",\"version\":0")), "type");
        expectField(put(person, id, transfer(id, "2000", cash, cash, ",\"version\":0")), "toAccountId");

        var now = body(get("/api/v1/transactions/" + id, person.auth()));
        assertThat(now.path("type").asString()).isEqualTo("transfer");
        assertThat(now.path("version").asLong()).isEqualTo(0);
        assertThat(balance(person, savings)).isEqualTo("8000.00");
        assertThat(balance(person, cash)).isEqualTo("2000.00");
    }

    @Test
    void anExpenseCantBecomeATransfer() throws Exception {
        var person = register();
        var savings = account(person, "Savings", "savings", "10000", "2026-01-01");
        var cash = accountId(person, "cash");
        var id = expense(person, "250").path("id").asString();
        expectField(put(person, id, transfer(id, "250", savings, cash, ",\"version\":0")), "type");
    }

    @Test
    void editingATransferMovesItsEntries() throws Exception {
        var person = register();
        var savings = account(person, "Savings", "savings", "10000", "2026-01-01");
        var wallet = account(person, "Wallet", "wallet", "0", "2026-01-01");
        var cash = accountId(person, "cash");
        var id = moved(person, "2000", savings, cash).path("id").asString();

        var response = put(person, id, transfer(id, "2000", savings, wallet, ",\"version\":0"));

        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        assertThat(body(response).path("toAccountId").asString()).isEqualTo(wallet);
        assertThat(balance(person, cash)).isEqualTo("0.00");
        assertThat(balance(person, wallet)).isEqualTo("2000.00");
        assertThat(balance(person, savings)).isEqualTo("8000.00");
    }

    @Test
    void deletingATransferPutsBothBalancesBack() throws Exception {
        var person = register();
        var savings = account(person, "Savings", "savings", "10000", "2026-01-01");
        var cash = accountId(person, "cash");
        var id = moved(person, "2000", savings, cash).path("id").asString();

        assertThat(delete(person, id).statusCode()).isEqualTo(200);

        assertThat(balance(person, savings)).isEqualTo("10000.00");
        assertThat(balance(person, cash)).isEqualTo("0.00");
    }

    @Test
    void aTransferToAnArchivedAccountReopensIt() throws Exception {
        var person = register();
        var savings = account(person, "Savings", "savings", "10000", "2026-01-01");
        var old = account(person, "Old wallet", "wallet", "0", "2026-01-01");
        assertThat(post("/api/v1/accounts/" + old + "/archive", "", person.auth()).statusCode()).isEqualTo(200);

        var saved = moved(person, "500", savings, old);

        assertThat(saved.path("reopenedAccounts").get(0).path("id").asString()).isEqualTo(old);
        assertThat(body(get("/api/v1/accounts/" + old, person.auth())).path("archived").asBoolean()).isFalse();
    }

    @Test
    void transfersUseOnlyYourOwnAccounts() throws Exception {
        var a = register();
        var b = register();
        var aSavings = account(a, "Savings", "savings", "10000", "2026-01-01");
        var bCash = accountId(b, "cash");

        expectField(create(b, transfer(UUID.randomUUID().toString(), "10", aSavings, bCash, "")), "fromAccountId");
        expectField(create(b, transfer(UUID.randomUUID().toString(), "10", bCash, aSavings, "")), "toAccountId");
        assertThat(balance(a, aSavings)).isEqualTo("10000.00");
    }
}
