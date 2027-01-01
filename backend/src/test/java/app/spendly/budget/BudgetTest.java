package app.spendly.budget;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import app.spendly.user.UserTestSupport;
import tools.jackson.databind.JsonNode;

/** Budgets: one overall and one per category, each carrying forward from its month (Phase 8a design). */
class BudgetTest extends UserTestSupport {

    Person person;
    String food;
    String transport;

    @BeforeEach
    void seed() throws Exception {
        person = register();
        food = category(person, "Food", "expense");
        transport = category(person, "Transport", "expense");
    }

    String category(Person who, String name, String kind) throws Exception {
        for (var c : body(get("/api/v1/categories", who.auth())).path("categories")) {
            if (c.path("name").asString().equals(name) && c.path("kind").asString().equals(kind)) {
                return c.path("id").asString();
            }
        }
        throw new AssertionError("No " + name);
    }

    HttpResponse<String> set(Person who, String categoryId, String amount, String startMonth) throws Exception {
        var category = categoryId == null ? "null" : "\"" + categoryId + "\"";
        var value = amount == null ? "null" : "\"" + amount + "\"";
        return method("PUT", "/api/v1/budgets",
                "{\"categoryId\":%s,\"amount\":%s,\"startMonth\":\"%s\"}".formatted(category, value, startMonth),
                who.auth());
    }

    void ok(HttpResponse<String> response) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
    }

    JsonNode budgets(Person who, String month) throws Exception {
        var response = get("/api/v1/budgets?month=" + month, who.auth());
        ok(response);
        return body(response);
    }

    @Test
    void aBudgetCarriesForwardAndEarlierMonthsKeepTheirs() throws Exception {
        ok(set(person, null, "35000", "2026-11"));
        ok(set(person, null, "30000", "2027-02"));

        assertThat(budgets(person, "2026-10").path("overall").isNull()).isTrue();
        assertThat(budgets(person, "2026-11").path("overall").path("amount").asString()).isEqualTo("35000.00");
        var january = budgets(person, "2027-01").path("overall");
        assertThat(january.path("amount").asString()).isEqualTo("35000.00");
        assertThat(january.path("startMonth").asString()).isEqualTo("2026-11");
        assertThat(budgets(person, "2027-05").path("overall").path("amount").asString()).isEqualTo("30000.00");
    }

    @Test
    void settingFromAMonthReplacesLaterChanges() throws Exception {
        ok(set(person, null, "35000", "2026-11"));
        ok(set(person, null, "30000", "2027-02"));
        ok(set(person, null, "40000", "2026-12"));

        assertThat(budgets(person, "2026-11").path("overall").path("amount").asString()).isEqualTo("35000.00");
        assertThat(budgets(person, "2027-03").path("overall").path("amount").asString()).isEqualTo("40000.00");
    }

    @Test
    void categoryBudgetsAreSeparateFromTheOverallOne() throws Exception {
        ok(set(person, food, "8000", "2026-12"));
        var response = set(person, transport, "4000.50", "2026-12");
        ok(response);

        var december = body(response);
        assertThat(december.path("month").asString()).isEqualTo("2026-12");
        assertThat(december.path("overall").isNull()).isTrue();
        var categories = december.path("categories");
        assertThat(categories).hasSize(2);
        assertThat(categories.findValuesAsString("categoryId")).containsExactlyInAnyOrder(food, transport);
        for (var c : categories) {
            assertThat(c.path("amount").asString()).isEqualTo(c.path("categoryId").asString().equals(food)
                    ? "8000.00" : "4000.50");
        }
    }

    @Test
    void removingStopsItFromThatMonthOn() throws Exception {
        ok(set(person, food, "8000", "2026-11"));
        ok(set(person, food, null, "2027-01"));

        assertThat(budgets(person, "2026-12").path("categories")).hasSize(1);
        assertThat(budgets(person, "2027-01").path("categories")).isEmpty();
        assertThat(budgets(person, "2027-06").path("categories")).isEmpty();
    }

    @Test
    void someoneElseNeverSeesOrUsesThem() throws Exception {
        ok(set(person, null, "35000", "2026-12"));
        ok(set(person, food, "8000", "2026-12"));
        var other = register();

        var theirs = budgets(other, "2026-12");
        assertThat(theirs.path("overall").isNull()).isTrue();
        assertThat(theirs.path("categories")).isEmpty();
        expectField(set(other, food, "100", "2026-12"), "categoryId"); // not their category
    }

    @Test
    void refusesWhatItCantSave() throws Exception {
        expectField(set(person, category(person, "Salary", "income"), "100", "2026-12"), "categoryId");
        expectField(set(person, null, "0", "2026-12"), "amount");
        expectField(set(person, null, "12.345", "2026-12"), "amount");
        expectField(set(person, null, "100", "2026-13"), "startMonth");
        expectField(method("PUT", "/api/v1/budgets", "{\"categoryId\":null,\"amount\":100,\"startMonth\":\"2026-12\"}",
                person.auth()), "amount"); // a JSON number, not text
        var bad = get("/api/v1/budgets?month=December", person.auth());
        expectField(bad, "month");
        assertThat(get("/api/v1/budgets?month=2026-12").statusCode()).isEqualTo(401);
    }

    void expectField(HttpResponse<String> response, String field) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(400);
        assertThat(body(response).path("errors").get(0).path("field").asString()).as(response.body()).isEqualTo(field);
    }
}
