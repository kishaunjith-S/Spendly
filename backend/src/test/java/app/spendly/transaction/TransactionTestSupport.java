package app.spendly.transaction;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import app.spendly.user.UserTestSupport;
import tools.jackson.databind.JsonNode;

/** Helpers for tests that record transactions. */
abstract class TransactionTestSupport extends UserTestSupport {

    @Autowired
    JdbcTemplate jdbc;

    static String today() {
        return LocalDate.now(ZoneId.of("Asia/Kolkata")).toString();
    }

    String accountId(Person person, String type) throws Exception {
        for (var a : body(get("/api/v1/accounts?includeArchived=true", person.auth())).path("accounts")) {
            if (a.path("type").asString().equals(type)) return a.path("id").asString();
        }
        throw new AssertionError("No " + type + " account");
    }

    String categoryId(Person person, String name, String kind) throws Exception {
        for (var c : body(get("/api/v1/categories", person.auth())).path("categories")) {
            if (c.path("name").asString().equals(name) && c.path("kind").asString().equals(kind)) {
                return c.path("id").asString();
            }
        }
        throw new AssertionError("No " + name);
    }

    String account(Person person, String name, String type, String balance, String date) throws Exception {
        var response = post("/api/v1/accounts", """
                {"name":"%s","type":"%s","openingBalance":"%s","openingDate":"%s"}""".formatted(name, type, balance, date),
                person.auth());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        return body(response).path("id").asString();
    }

    static String json(String id, String type, String amount, String categoryId, String accountId, String localDate,
            String extra) {
        return """
                {"id":"%s","type":"%s","amount":"%s","categoryId":"%s","accountId":"%s",
                 "occurredAt":"%sT12:00:00Z","localDate":"%s","timeZone":"Asia/Kolkata"%s}"""
                .formatted(id, type, amount, categoryId, accountId, localDate, localDate, extra);
    }

    HttpResponse<String> create(Person person, String body) throws Exception {
        return post("/api/v1/transactions", body, person.auth());
    }

    /** A ₹amount expense on Food from Cash today; returns the saved transaction. */
    JsonNode expense(Person person, String amount) throws Exception {
        var response = create(person, json(UUID.randomUUID().toString(), "expense", amount,
                categoryId(person, "Food", "expense"), accountId(person, "cash"), today(), ""));
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        return body(response);
    }

    String balance(Person person, String accountId) throws Exception {
        return body(get("/api/v1/accounts/" + accountId, person.auth())).path("balance").asString();
    }

    HttpResponse<String> delete(Person person, String id) throws Exception {
        return method("DELETE", "/api/v1/transactions/" + id, null, person.auth());
    }
}
