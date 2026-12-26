package app.spendly.account;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.time.ZoneId;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import app.spendly.user.UserTestSupport;
import tools.jackson.databind.JsonNode;

class AccountTest extends UserTestSupport {

    @Autowired
    JdbcTemplate jdbc;

    static String today() {
        return LocalDate.now(ZoneId.of("Asia/Kolkata")).toString();
    }

    HttpResponse<String> create(Person person, String name, String type, String balance, String date) throws Exception {
        return post("/api/v1/accounts", """
                {"name":"%s","type":"%s","openingBalance":"%s","openingDate":"%s"}""".formatted(name, type, balance, date),
                person.auth());
    }

    JsonNode created(Person person, String name, String type, String balance) throws Exception {
        var response = create(person, name, type, balance, today());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        return body(response);
    }

    JsonNode list(Person person, String query) throws Exception {
        var response = get("/api/v1/accounts" + query, person.auth());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return body(response);
    }

    JsonNode cash(Person person) throws Exception {
        for (var account : list(person, "").path("accounts")) {
            if (account.path("type").asString().equals("cash")) return account;
        }
        throw new AssertionError("No Cash account");
    }

    String field(HttpResponse<String> response) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(400);
        return body(response).path("errors").get(0).path("field").asString();
    }

    @Test
    void registeringCreatesACashAccountAtZeroToday() throws Exception {
        var person = register();
        var accounts = list(person, "").path("accounts");

        assertThat(accounts).hasSize(1);
        var cash = accounts.get(0);
        assertThat(cash.path("name").asString()).isEqualTo("Cash");
        assertThat(cash.path("type").asString()).isEqualTo("cash");
        assertThat(cash.path("openingBalance").asString()).isEqualTo("0.00");
        assertThat(cash.path("balance").asString()).isEqualTo("0.00");
        assertThat(cash.path("currency").asString()).isEqualTo("INR");
        assertThat(cash.path("openingDate").asString()).isEqualTo(today());
        assertThat(cash.path("canArchive").asBoolean()).isFalse();
    }

    @Test
    void anAccountKeepsItsExactAmountAndCountsTowardsTheTotal() throws Exception {
        var person = register();
        var bank = created(person, "HDFC savings", "savings", "18500.50");
        created(person, "Credit card", "credit_card", "-6000");

        assertThat(bank.path("openingBalance").asString()).isEqualTo("18500.50");
        assertThat(bank.path("balance").asString()).isEqualTo("18500.50");
        var all = list(person, "");
        assertThat(all.path("accounts")).hasSize(3);
        assertThat(all.path("total").asString()).isEqualTo("12500.50");
        assertThat(all.path("cardDues").asString()).isEqualTo("-6000.00");
    }

    @Test
    void amountsAreTextAndNeverLosePaise() throws Exception {
        var person = register();
        var account = created(person, "Wallet", "wallet", "0.10");
        created(person, "Other", "other", "0.20");
        assertThat(account.path("balance").isString()).isTrue();
        assertThat(list(person, "").path("total").asString()).isEqualTo("0.30");
    }

    @Test
    void badFieldsAreNamed() throws Exception {
        var person = register();
        assertThat(field(create(person, "", "savings", "1", today()))).isEqualTo("name");
        assertThat(field(create(person, "x".repeat(41), "savings", "1", today()))).isEqualTo("name");
        assertThat(field(create(person, "Bank", "stocks", "1", today()))).isEqualTo("type");
        assertThat(field(create(person, "Bank", "savings", "1.005", today()))).isEqualTo("openingBalance");
        assertThat(field(create(person, "Bank", "savings", "1".repeat(18), today()))).isEqualTo("openingBalance");
    }

    @Test
    void theStartingDateCantBeInTheFuture() throws Exception {
        var person = register();
        var tomorrow = LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(1).toString();
        var later = LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(3).toString();

        assertThat(create(person, "Bank", "savings", "1", tomorrow).statusCode()).isEqualTo(201); // a day's allowance
        assertThat(field(create(person, "Bank 2", "savings", "1", later))).isEqualTo("openingDate");
        assertThat(create(person, "Old", "savings", "1", "2020-04-01").statusCode()).isEqualTo(201);
    }

    @Test
    void namesAreUniqueIgnoringCaseAmongOpenAccounts() throws Exception {
        var person = register();
        created(person, "HDFC", "savings", "0");
        assertThat(field(create(person, "hdfc", "current", "0", today()))).isEqualTo("name");

        var other = register();
        assertThat(create(other, "HDFC", "savings", "0", today()).statusCode()).isEqualTo(201);
    }

    @Test
    void editingChangesTheAccountAndChecksTheVersion() throws Exception {
        var person = register();
        var account = created(person, "Bank", "savings", "100");
        var id = account.path("id").asString();
        var version = account.path("version").asLong();

        var edit = method("PUT", "/api/v1/accounts/" + id, """
                {"name":"Bank of Baroda","type":"current","openingBalance":"250.75","openingDate":"2026-12-01","version":%d}"""
                .formatted(version), person.auth());
        assertThat(edit.statusCode()).as(edit.body()).isEqualTo(200);
        assertThat(body(edit).path("name").asString()).isEqualTo("Bank of Baroda");
        assertThat(body(edit).path("balance").asString()).isEqualTo("250.75");
        assertThat(body(edit).path("openingDate").asString()).isEqualTo("2026-12-01");

        var stale = method("PUT", "/api/v1/accounts/" + id, """
                {"name":"Old copy","type":"current","openingBalance":"1","openingDate":"2026-12-01","version":%d}"""
                .formatted(version), person.auth());
        expectCode(stale, 409, "conflict");
    }

    @Test
    void onlyAnEmptyAccountCanBeArchived() throws Exception {
        var person = register();
        var full = created(person, "Bank", "savings", "100").path("id").asString();
        var empty = created(person, "Wallet", "wallet", "0").path("id").asString();

        expectCode(post("/api/v1/accounts/" + full + "/archive", "{}", person.auth()), 409, "balance_not_zero");
        var archived = post("/api/v1/accounts/" + empty + "/archive", "{}", person.auth());
        assertThat(archived.statusCode()).as(archived.body()).isEqualTo(200);
        assertThat(body(archived).path("archived").asBoolean()).isTrue();

        assertThat(list(person, "").path("accounts")).extracting(a -> a.path("id").asString()).doesNotContain(empty);
        assertThat(list(person, "?includeArchived=true").path("accounts"))
                .extracting(a -> a.path("id").asString()).contains(empty);

        var restored = post("/api/v1/accounts/" + empty + "/restore", "{}", person.auth());
        assertThat(body(restored).path("archived").asBoolean()).isFalse();
    }

    @Test
    void anArchivedNameCanBeReusedButNotRestoredOverAnother() throws Exception {
        var person = register();
        var old = created(person, "Wallet", "wallet", "0").path("id").asString();
        post("/api/v1/accounts/" + old + "/archive", "{}", person.auth());
        created(person, "Wallet", "wallet", "0");

        expectCode(post("/api/v1/accounts/" + old + "/restore", "{}", person.auth()), 409, "name_taken");
    }

    @Test
    void theCashAccountCanBeRenamedButNotArchived() throws Exception {
        var person = register();
        var cash = cash(person);
        var id = cash.path("id").asString();

        expectCode(post("/api/v1/accounts/" + id + "/archive", "{}", person.auth()), 409, "cannot_archive");
        var renamed = method("PUT", "/api/v1/accounts/" + id, """
                {"name":"Pocket money","type":"cash","openingBalance":"0","openingDate":"%s","version":%d}"""
                .formatted(today(), cash.path("version").asLong()), person.auth());
        assertThat(renamed.statusCode()).as(renamed.body()).isEqualTo(200);
        assertThat(body(renamed).path("name").asString()).isEqualTo("Pocket money");
    }

    @Test
    void anotherPersonsAccountIsNotFoundEverywhere() throws Exception {
        var meera = register();
        var arjun = register();
        var account = created(meera, "Meera's bank", "savings", "5000");
        var id = account.path("id").asString();
        var edit = """
                {"name":"Taken","type":"savings","openingBalance":"0","openingDate":"%s","version":%d}"""
                .formatted(today(), account.path("version").asLong());

        expectCode(get("/api/v1/accounts/" + id, arjun.auth()), 404, "not_found");
        expectCode(method("PUT", "/api/v1/accounts/" + id, edit, arjun.auth()), 404, "not_found");
        expectCode(post("/api/v1/accounts/" + id + "/archive", "{}", arjun.auth()), 404, "not_found");
        expectCode(post("/api/v1/accounts/" + id + "/restore", "{}", arjun.auth()), 404, "not_found");
        assertThat(list(arjun, "?includeArchived=true").toString()).doesNotContain(id, "Meera's bank");
        assertThat(get("/api/v1/accounts/" + id, meera.auth()).statusCode()).isEqualTo(200);
    }

    @Test
    void anUnknownOrMalformedIdIsNotFound() throws Exception {
        var person = register();
        expectCode(get("/api/v1/accounts/00000000-0000-0000-0000-000000000000", person.auth()), 404, "not_found");
        expectCode(get("/api/v1/accounts/not-an-id", person.auth()), 404, "not_found");
    }

    @Test
    void accountsNeedALogin() throws Exception {
        assertThat(get("/api/v1/accounts").statusCode()).isEqualTo(401);
    }

    @Test
    void deletingThePersonDeletesTheirAccounts() throws Exception {
        var person = register();
        created(person, "Bank", "savings", "100");
        method("DELETE", "/api/v1/me", "{\"password\":\"" + PASSWORD + "\"}", person.auth());

        var left = jdbc.queryForObject("select count(*) from accounts a where not exists "
                + "(select 1 from users u where u.id = a.user_id)", Integer.class);
        assertThat(left).isZero();
    }
}
