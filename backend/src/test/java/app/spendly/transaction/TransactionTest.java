package app.spendly.transaction;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

class TransactionTest extends TransactionTestSupport {

    @Test
    void anExpenseLowersItsAccount() throws Exception {
        var person = register();
        var saved = expense(person, "250");

        assertThat(saved.path("amount").asString()).isEqualTo("250.00");
        assertThat(saved.path("type").asString()).isEqualTo("expense");
        assertThat(saved.path("version").asLong()).isZero();
        assertThat(saved.path("reopenedAccounts")).isEmpty();
        assertThat(balance(person, accountId(person, "cash"))).isEqualTo("-250.00");
    }

    @Test
    void incomeRaisesItsAccount() throws Exception {
        var person = register();
        var response = create(person, json(UUID.randomUUID().toString(), "income", "5000",
                categoryId(person, "Salary", "income"), accountId(person, "cash"), today(), ""));

        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        assertThat(balance(person, accountId(person, "cash"))).isEqualTo("5000.00");
    }

    @Test
    void theSameIdTwiceGivesOneTransaction() throws Exception {
        var person = register();
        var id = UUID.randomUUID().toString();
        var food = categoryId(person, "Food", "expense");
        var cash = accountId(person, "cash");
        assertThat(create(person, json(id, "expense", "250", food, cash, today(), "")).statusCode()).isEqualTo(201);

        var again = create(person, json(id, "expense", "999", food, cash, today(), ""));

        assertThat(again.statusCode()).as(again.body()).isEqualTo(200);
        assertThat(body(again).path("amount").asString()).isEqualTo("250.00");
        assertThat(jdbc.queryForObject("select count(*) from transactions where id = ?", Integer.class,
                UUID.fromString(id))).isEqualTo(1);
        assertThat(balance(person, cash)).isEqualTo("-250.00");
    }

    @Test
    void aCreateRaceStillGivesOneTransaction() throws Exception {
        var person = register();
        var body = json(UUID.randomUUID().toString(), "expense", "250", categoryId(person, "Food", "expense"),
                accountId(person, "cash"), today(), "");

        var first = CompletableFuture.supplyAsync(() -> send(person, body));
        var second = CompletableFuture.supplyAsync(() -> send(person, body));

        assertThat(java.util.List.of(first.get(), second.get())).allMatch(s -> s == 200 || s == 201).contains(201);
        assertThat(balance(person, accountId(person, "cash"))).isEqualTo("-250.00");
    }

    private int send(Person person, String body) {
        try {
            return create(person, body).statusCode();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    @Test
    void aDeletedIdGives410() throws Exception {
        var person = register();
        var saved = expense(person, "250");
        var id = saved.path("id").asString();
        assertThat(delete(person, id).statusCode()).isEqualTo(200);

        var again = create(person, json(id, "expense", "250", saved.path("categoryId").asString(),
                saved.path("accountId").asString(), today(), ""));

        expectCode(again, 410, "transaction_deleted");
        expectCode(get("/api/v1/transactions/" + id, person.auth()), 410, "transaction_deleted");
    }

    @Test
    void anotherUsersIdGives409() throws Exception {
        var owner = register();
        var saved = create(owner, json(UUID.randomUUID().toString(), "expense", "4321.99",
                categoryId(owner, "Food", "expense"), accountId(owner, "cash"), today(), ",\"merchant\":\"Secret Shop\""));
        var id = body(saved).path("id").asString();
        var other = register();

        var response = create(other, json(id, "expense", "1", categoryId(other, "Food", "expense"),
                accountId(other, "cash"), today(), ""));

        expectCode(response, 409, "conflict");
        assertThat(response.body()).doesNotContain("4321.99").doesNotContain("Secret Shop");
    }

    @Test
    void deleteRemovesEntriesAndIsSafeToRepeat() throws Exception {
        var person = register();
        var id = expense(person, "250").path("id").asString();

        var first = delete(person, id);
        assertThat(first.statusCode()).as(first.body()).isEqualTo(200);
        assertThat(body(first).path("reopenedAccounts")).isEmpty();
        assertThat(balance(person, accountId(person, "cash"))).isEqualTo("0.00");
        assertThat(delete(person, id).statusCode()).isEqualTo(200);
    }

    @Test
    void readingOneGivesItsDetails() throws Exception {
        var person = register();
        var id = expense(person, "250").path("id").asString();

        var one = body(get("/api/v1/transactions/" + id, person.auth()));

        assertThat(one.path("amount").asString()).isEqualTo("250.00");
        assertThat(one.path("localDate").asString()).isEqualTo(today());
    }

    @Test
    void refusedInputs() throws Exception {
        var person = register();
        var food = categoryId(person, "Food", "expense");
        var salary = categoryId(person, "Salary", "income");
        var cash = accountId(person, "cash");
        var tooLate = LocalDate.now(ZoneOffset.ofHours(14)).plusDays(1).toString();
        var other = register();

        expectField(json(id(), "expense", "0", food, cash, today(), ""), person, "amount");
        expectField(json(id(), "expense", "-5", food, cash, today(), ""), person, "amount");
        expectField(json(id(), "expense", "1000000000.00", food, cash, today(), ""), person, "amount");
        expectField(json(id(), "expense", "1.234", food, cash, today(), ""), person, "amount");
        expectField(json(id(), "expense", "10", food, cash, tooLate, ""), person, "localDate");
        expectField(json(id(), "expense", "10", salary, cash, today(), ""), person, "categoryId");
        expectField(json(id(), "expense", "10", food, accountId(other, "cash"), today(), ""), person, "accountId");
        expectField(json(id(), "expense", "10", categoryId(other, "Food", "expense"), cash, today(), ""), person,
                "categoryId");
        expectField(json(id(), "transfer", "10", food, cash, today(), ""), person, "categoryId");
        expectField(json(id(), "expense", "10", food, cash, today(), "").replace("Asia/Kolkata", "Mars/Base"), person,
                "timeZone");
        expectField(json(id(), "expense", "10", food, cash, today(), ",\"paymentMethod\":\"cheque\""), person,
                "paymentMethod");
        expectField(json(id(), "expense", "10", food, cash, today(), ",\"merchant\":\"" + "m".repeat(61) + "\""),
                person, "merchant");
    }

    private static String id() {
        return UUID.randomUUID().toString();
    }

    private void expectField(String json, Person person, String field) throws Exception {
        var response = create(person, json);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(400);
        assertThat(body(response).path("errors").get(0).path("field").asString()).as(response.body()).isEqualTo(field);
    }

    @Test
    void transactionsAreIsolated() throws Exception {
        var owner = register();
        var id = expense(owner, "250").path("id").asString();
        var other = register();

        expectCode(get("/api/v1/transactions/" + id, other.auth()), 404, "not_found");
        expectCode(delete(other, id), 404, "not_found");
        assertThat(balance(owner, accountId(owner, "cash"))).isEqualTo("-250.00");
    }

    @Test
    void anEntryOnAnArchivedAccountReopensIt() throws Exception {
        var person = register();
        var paytm = account(person, "Paytm", "wallet", "0", "2026-06-10");
        assertThat(post("/api/v1/accounts/" + paytm + "/archive", "{}", person.auth()).statusCode()).isEqualTo(200);

        var response = create(person, json(id(), "expense", "100", categoryId(person, "Food", "expense"), paytm,
                today(), ""));

        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        var reopened = body(response).path("reopenedAccounts");
        assertThat(reopened).hasSize(1);
        assertThat(reopened.get(0).path("name").asString()).isEqualTo("Paytm");
        assertThat(body(get("/api/v1/accounts/" + paytm, person.auth())).path("archived").asBoolean()).isFalse();
    }

    @Test
    void aReopenedAccountWhoseNameIsTakenIsRenamed() throws Exception {
        var person = register();
        var paytm = account(person, "Paytm", "wallet", "0", "2026-06-10");
        post("/api/v1/accounts/" + paytm + "/archive", "{}", person.auth());
        account(person, "Paytm", "wallet", "0", "2026-06-10");

        var response = create(person, json(id(), "expense", "100", categoryId(person, "Food", "expense"), paytm,
                today(), ""));

        assertThat(body(response).path("reopenedAccounts").get(0).path("name").asString()).isEqualTo("Paytm (restored)");
    }

    @Test
    void aBackdatedEntryLeavesAnArchivedAccountArchived() throws Exception {
        var person = register();
        var paytm = account(person, "Paytm", "wallet", "0", "2026-06-10");
        post("/api/v1/accounts/" + paytm + "/archive", "{}", person.auth());

        var response = create(person, json(id(), "expense", "100", categoryId(person, "Food", "expense"), paytm,
                "2026-06-01", ""));

        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        assertThat(body(response).path("reopenedAccounts")).isEmpty();
        assertThat(body(get("/api/v1/accounts/" + paytm, person.auth())).path("archived").asBoolean()).isTrue();
    }

    @Test
    void anArchivedCategoryStillAcceptsEntries() throws Exception {
        var person = register();
        var food = categoryId(person, "Food", "expense");
        jdbc.update("update categories set archived_at = now() where id = ?", UUID.fromString(food));

        var response = create(person, json(id(), "expense", "10", food, accountId(person, "cash"), today(), ""));

        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
    }

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    void transactionDetailsNeverReachTheLog(CapturedOutput output) throws Exception {
        var person = register();
        var response = create(person, json(id(), "expense", "777.77", categoryId(person, "Food", "expense"),
                accountId(person, "cash"), today(), ",\"merchant\":\"Corner Cafe 7Q\",\"notes\":\"note-7Q\""));
        assertThat(response.statusCode()).isEqualTo(201);

        awaitLog(output, "POST /api/v1/transactions 201");
        assertThat(output.getAll()).doesNotContain("777.77").doesNotContain("Corner Cafe 7Q").doesNotContain("note-7Q");
    }
}
