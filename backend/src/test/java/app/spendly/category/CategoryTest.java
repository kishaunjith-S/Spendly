package app.spendly.category;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import app.spendly.user.UserTestSupport;
import tools.jackson.databind.JsonNode;

class CategoryTest extends UserTestSupport {

    @Autowired
    JdbcTemplate jdbc;

    JsonNode categories(Person person, String query) throws Exception {
        var response = get("/api/v1/categories" + query, person.auth());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return body(response).path("categories");
    }

    static String firstOf(JsonNode list, String kind, String field) {
        for (var c : list) if (c.path("kind").asString().equals(kind)) return c.path(field).asString();
        throw new AssertionError("No " + kind);
    }

    @Test
    void registeringCopiesTheDefaultCategories() throws Exception {
        var list = categories(register(), "");

        var expense = new ArrayList<String>();
        var income = new ArrayList<String>();
        var fallbacks = new ArrayList<String>();
        for (var c : list) {
            (c.path("kind").asString().equals("expense") ? expense : income).add(c.path("name").asString());
            if (c.path("fallback").asBoolean()) fallbacks.add(c.path("name").asString());
            assertThat(c.path("recentUses").asLong()).isZero();
            assertThat(c.path("archived").asBoolean()).isFalse();
        }
        assertThat(expense).containsExactly("Food", "Groceries", "Transport", "Fuel", "Shopping", "Entertainment",
                "Health", "Education", "Rent", "Bills", "Travel", "Subscriptions", "Personal Care", "Investments",
                "Other");
        assertThat(income).containsExactly("Salary", "Freelancing", "Business", "Interest", "Investments", "Gifts",
                "Other");
        assertThat(firstOf(list, "expense", "icon")).isEqualTo("food");
        assertThat(firstOf(list, "expense", "colour")).isEqualTo("blue");
        assertThat(fallbacks).containsExactly("Other", "Other");
    }

    @Test
    void anExistingUserGetsTheDefaultsFromTheFunction() {
        var id = UUID.randomUUID();
        jdbc.update("""
                insert into users (id, email, password_hash, name, time_zone, created_at, updated_at)
                values (?, ?, 'x', 'Old', 'Asia/Kolkata', now(), now())""", id, uniqueEmail());

        jdbc.queryForList("select copy_default_categories(?)", id);

        assertThat(jdbc.queryForObject("select count(*) from categories where user_id = ?", Integer.class, id))
                .isEqualTo(22);
    }

    @Test
    void categoriesAreIsolated() throws Exception {
        var mine = new ArrayList<String>();
        for (var c : categories(register(), "")) mine.add(c.path("id").asString());

        for (var c : categories(register(), "")) assertThat(mine).doesNotContain(c.path("id").asString());
    }

    @Test
    void archivedCategoriesAreHiddenUnlessAsked() throws Exception {
        var person = register();
        var food = firstOf(categories(person, ""), "expense", "id");
        jdbc.update("update categories set archived_at = now() where id = ?", UUID.fromString(food));

        var open = categories(person, "");
        assertThat(open).hasSize(21);
        var all = categories(person, "?includeArchived=true");
        assertThat(all).hasSize(22);
        for (var c : all) {
            if (c.path("id").asString().equals(food)) assertThat(c.path("archived").asBoolean()).isTrue();
        }
    }

    @Test
    void recentUsesCountsTheLast90Days() throws Exception {
        var person = register();
        var list = categories(person, "");
        var food = firstOf(list, "expense", "id");
        var cash = body(get("/api/v1/accounts", person.auth())).path("accounts").get(0).path("id").asString();
        var today = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"));
        for (var date : new java.time.LocalDate[] {today, today, today.minusDays(120)}) {
            var response = post("/api/v1/transactions", """
                    {"id":"%s","type":"expense","amount":"10","categoryId":"%s","accountId":"%s",
                     "occurredAt":"%sT12:00:00Z","localDate":"%s","timeZone":"Asia/Kolkata"}"""
                    .formatted(UUID.randomUUID(), food, cash, date, date), person.auth());
            assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        }

        for (var c : categories(person, "")) {
            assertThat(c.path("recentUses").asLong()).isEqualTo(c.path("id").asString().equals(food) ? 2 : 0);
        }
    }
}
