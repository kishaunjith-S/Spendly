package app.spendly.transaction;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

/** Home's month: spending, income and where it went (Phase 7 design). */
class TransactionSummaryTest extends TransactionTestSupport {

    Person person;
    String cash;
    String savings;
    String food;
    String transport;
    String salary;

    @BeforeEach
    void seed() throws Exception {
        person = register();
        cash = accountId(person, "cash");
        savings = account(person, "Savings", "savings", "100000", "2026-01-01");
        food = categoryId(person, "Food", "expense");
        transport = categoryId(person, "Transport", "expense");
        salary = categoryId(person, "Salary", "income");
    }

    static String id() {
        return UUID.randomUUID().toString();
    }

    String add(String body) throws Exception {
        var response = create(person, body);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        return body(response).path("id").asString();
    }

    JsonNode summary(Person who, String month) throws Exception {
        var response = get("/api/v1/transactions/summary?month=" + month, who.auth());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return body(response);
    }

    @Test
    void addsUpTheMonthByLocalDateLargestCategoryFirst() throws Exception {
        add(json(id(), "expense", "250", food, cash, "2026-12-30", ""));
        add(json(id(), "expense", "40", transport, cash, "2026-12-01", ""));
        add(json(id(), "expense", "300.50", food, savings, "2026-12-15", ""));
        add(json(id(), "income", "5000", salary, savings, "2026-12-15", ""));
        add(json(id(), "expense", "600", transport, cash, "2026-11-30", "")); // November
        add(json(id(), "expense", "99", transport, cash, "2027-01-01", "")); // January

        var december = summary(person, "2026-12");

        // Food 250 + 300.50 = 550.50; Transport 40; spending 590.50; income 5000.
        assertThat(december.path("month").asString()).isEqualTo("2026-12");
        assertThat(december.path("spending").asString()).isEqualTo("590.50");
        assertThat(december.path("income").asString()).isEqualTo("5000.00");
        var categories = december.path("categories");
        assertThat(categories).hasSize(2);
        assertThat(categories.get(0).path("categoryId").asString()).isEqualTo(food);
        assertThat(categories.get(0).path("spending").asString()).isEqualTo("550.50");
        assertThat(categories.get(1).path("categoryId").asString()).isEqualTo(transport);
        assertThat(categories.get(1).path("spending").asString()).isEqualTo("40.00");
        assertThat(december.path("firstMonth").asString()).isEqualTo("2026-11");
    }

    @Test
    void leavesOutTransfersAndDeletedEntries() throws Exception {
        add("""
                {"id":"%s","type":"transfer","amount":"2000","fromAccountId":"%s","toAccountId":"%s",
                 "occurredAt":"2026-12-30T12:00:00Z","localDate":"2026-12-30","timeZone":"Asia/Kolkata"}"""
                .formatted(id(), savings, cash));
        var gone = add(json(id(), "expense", "700", food, cash, "2026-12-10", ""));
        add(json(id(), "expense", "100", food, cash, "2026-12-11", ""));
        assertThat(delete(person, gone).statusCode()).isEqualTo(200);

        var december = summary(person, "2026-12");

        assertThat(december.path("spending").asString()).isEqualTo("100.00");
        assertThat(december.path("income").asString()).isEqualTo("0.00");
        assertThat(december.path("categories")).hasSize(1);
    }

    @Test
    void neverCountsSomeoneElsesEntries() throws Exception {
        add(json(id(), "expense", "250", food, cash, "2026-12-30", ""));
        var other = register();

        var theirs = summary(other, "2026-12");

        assertThat(theirs.path("spending").asString()).isEqualTo("0.00");
        assertThat(theirs.path("categories")).isEmpty();
        assertThat(theirs.path("firstMonth").isNull()).isTrue();
    }

    @Test
    void anEmptyMonthIsZero() throws Exception {
        add(json(id(), "expense", "250", food, cash, "2026-12-30", ""));

        var november = summary(person, "2026-11");

        assertThat(november.path("spending").asString()).isEqualTo("0.00");
        assertThat(november.path("income").asString()).isEqualTo("0.00");
        assertThat(november.path("categories")).isEmpty();
        assertThat(november.path("firstMonth").asString()).isEqualTo("2026-12");
    }

    @Test
    void refusesAMonthItCantRead() throws Exception {
        for (var bad : new String[] {"2026-13", "December", "2026-12-01", ""}) {
            var response = get("/api/v1/transactions/summary?month=" + bad, person.auth());
            assertThat(response.statusCode()).as(bad).isEqualTo(400);
            assertThat(body(response).path("errors").get(0).path("field").asString()).as(response.body())
                    .isEqualTo("month");
        }
    }

    @Test
    void needsALogin() throws Exception {
        assertThat(get("/api/v1/transactions/summary?month=2026-12").statusCode()).isEqualTo(401);
    }
}
