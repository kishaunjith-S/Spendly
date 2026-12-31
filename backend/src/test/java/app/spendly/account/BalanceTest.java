package app.spendly.account;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import app.spendly.user.UserTestSupport;
import tools.jackson.databind.JsonNode;

/** Balance = opening balance + entries from the opening date onwards (Phase 1 money rule 3). */
class BalanceTest extends UserTestSupport {

    @Autowired
    JdbcTemplate jdbc;

    UUID userId(Person person) {
        return jdbc.queryForObject("select id from users where email = ?", UUID.class, person.email());
    }

    JsonNode account(Person person, String name, String type, String balance, String date) throws Exception {
        var response = post("/api/v1/accounts", """
                {"name":"%s","type":"%s","openingBalance":"%s","openingDate":"%s"}""".formatted(name, type, balance, date),
                person.auth());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        return body(response);
    }

    /** Writes an expense and its entry straight to the database: this test is about the balance rule alone. */
    void entry(Person person, JsonNode account, String amount, String date) {
        var user = userId(person);
        var category = jdbc.queryForObject("select id from categories where user_id = ? and kind = 'expense' limit 1",
                UUID.class, user);
        var transaction = UUID.randomUUID();
        var signed = new BigDecimal(amount);
        jdbc.update("""
                insert into transactions (id, user_id, type, amount, category_id, occurred_at, local_date, time_zone,
                                          version, created_at, updated_at)
                values (?, ?, 'expense', ?, ?, now(), ?, 'Asia/Kolkata', 0, now(), now())""",
                transaction, user, signed.abs(), category, LocalDate.parse(date));
        jdbc.update("insert into account_entries (id, user_id, transaction_id, account_id, amount, local_date) values (?, ?, ?, ?, ?, ?)",
                UUID.randomUUID(), user, transaction, UUID.fromString(account.path("id").asString()), signed,
                LocalDate.parse(date));
    }

    String balance(Person person, JsonNode account) throws Exception {
        return body(get("/api/v1/accounts/" + account.path("id").asString(), person.auth())).path("balance").asString();
    }

    @Test
    void entriesFromTheOpeningDateCountTowardsTheBalance() throws Exception {
        var person = register();
        var bank = account(person, "Bank", "savings", "10000", "2026-06-10");
        entry(person, bank, "-250.00", "2026-06-10");
        entry(person, bank, "-250.00", "2026-06-12");

        assertThat(balance(person, bank)).isEqualTo("9500.00");
    }

    @Test
    void entriesBeforeTheOpeningDateDoNotChangeTheBalance() throws Exception {
        var person = register();
        var bank = account(person, "Bank", "savings", "10000", "2026-06-10");
        entry(person, bank, "-500.00", "2026-06-03");

        assertThat(balance(person, bank)).isEqualTo("10000.00");
    }

    @Test
    void changingTheOpeningDateRecountsTheBalance() throws Exception {
        var person = register();
        var bank = account(person, "Bank", "savings", "10000", "2026-06-10");
        entry(person, bank, "-500.00", "2026-06-03");

        var response = method("PUT", "/api/v1/accounts/" + bank.path("id").asString(), """
                {"name":"Bank","type":"savings","openingBalance":"10000","openingDate":"2026-06-01","version":0}""",
                person.auth());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);

        assertThat(body(response).path("balance").asString()).isEqualTo("9500.00");
    }

    @Test
    void anArchivedAccountReopensWhenAnEditMakesItsBalanceNonZero() throws Exception {
        var person = register();
        var savings = account(person, "Savings", "savings", "500", "2026-06-01");
        entry(person, savings, "-500.00", "2026-06-05");
        var id = savings.path("id").asString();
        assertThat(post("/api/v1/accounts/" + id + "/archive", "", person.auth()).statusCode()).isEqualTo(200);

        var response = method("PUT", "/api/v1/accounts/" + id, """
                {"name":"Savings","type":"savings","openingBalance":"500","openingDate":"2026-06-10","version":1}""",
                person.auth());

        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        assertThat(body(response).path("balance").asString()).isEqualTo("500.00");
        assertThat(body(response).path("archived").asBoolean()).isFalse();
        assertThat(body(get("/api/v1/accounts", person.auth())).path("total").asString()).isEqualTo("500.00");
    }

    @Test
    void theTotalAddsEveryOpenBalance() throws Exception {
        var person = register();
        var bank = account(person, "Bank", "savings", "10000", "2026-06-10");
        var card = account(person, "Card", "credit_card", "-1000", "2026-06-10");
        entry(person, bank, "-250.00", "2026-06-11");
        entry(person, card, "-3000.00", "2026-06-11");

        var list = body(get("/api/v1/accounts", person.auth()));
        assertThat(list.path("total").asString()).isEqualTo("5750.00");
        assertThat(list.path("cardDues").asString()).isEqualTo("-4000.00");
    }

    @Test
    void anEntryCannotPointAtAnotherUsersAccount() throws Exception {
        var mine = register();
        var theirs = register();
        var theirBank = account(theirs, "Bank", "savings", "0", "2026-06-10");

        assertThatThrownBy(() -> entry(mine, theirBank, "-1.00", "2026-06-11"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
