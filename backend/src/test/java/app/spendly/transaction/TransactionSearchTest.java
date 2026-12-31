package app.spendly.transaction;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

/** History's search, filters, sorting and count (spec section 5, 6b). */
class TransactionSearchTest extends TransactionTestSupport {

    Person person;
    String cash;
    String savings;
    String food;
    String transport;
    String groceries;
    /** Seed name → transaction ID. */
    final Map<String, String> seeded = new LinkedHashMap<>();

    @BeforeEach
    void seed() throws Exception {
        person = register();
        cash = accountId(person, "cash");
        savings = account(person, "Savings", "savings", "100000", "2026-01-01");
        food = categoryId(person, "Food", "expense");
        transport = categoryId(person, "Transport", "expense");
        groceries = categoryId(person, "Groceries", "expense");
        var salary = categoryId(person, "Salary", "income");

        add("lunch", json(id(), "expense", "250", food, cash, "2026-12-30", ",\"merchant\":\"Corner Café\""));
        add("metro", json(id(), "expense", "40", transport, cash, "2026-12-30", ""));
        add("move", """
                {"id":"%s","type":"transfer","amount":"2000","fromAccountId":"%s","toAccountId":"%s",
                 "occurredAt":"2026-12-30T12:00:00Z","localDate":"2026-12-30","timeZone":"Asia/Kolkata"}"""
                .formatted(id(), savings, cash));
        add("cake", json(id(), "expense", "1250.50", groceries, savings, "2026-12-15", ",\"notes\":\"Birthday cake\""));
        add("pay", json(id(), "income", "5000", salary, savings, "2026-12-15", ""));
        add("sale", json(id(), "expense", "300", food, cash, "2026-12-15", ",\"notes\":\"50% off\""));
        add("dinner", json(id(), "expense", "600", food, cash, "2026-11-20", ",\"description\":\"Dinner\""));
        add("bus", json(id(), "expense", "99", transport, savings, "2026-11-20", ""));
    }

    static String id() {
        return UUID.randomUUID().toString();
    }

    void add(String name, String body) throws Exception {
        var response = create(person, body);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        seeded.put(name, body(response).path("id").asString());
    }

    static String q(String text) {
        return URLEncoder.encode(text, StandardCharsets.UTF_8);
    }

    JsonNode page(Person who, String query) throws Exception {
        var response = get("/api/v1/transactions?" + query, who.auth());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return body(response);
    }

    /** The seed names matching a query, in the order the server sent them, across every page. */
    List<String> names(String query) throws Exception {
        var byId = new LinkedHashMap<String, String>();
        seeded.forEach((name, id) -> byId.put(id, name));
        var names = new ArrayList<String>();
        for (var n = 0; ; n++) {
            var page = page(person, query + "&size=3&page=" + n);
            for (var item : page.path("items")) names.add(byId.getOrDefault(item.path("id").asString(), "?"));
            if (!page.path("hasMore").asBoolean()) return names;
        }
    }

    long count(Person who, String query) throws Exception {
        var response = get("/api/v1/transactions/count?" + query, who.auth());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return body(response).path("count").asLong();
    }

    void expectField(String query, String field) throws Exception {
        for (var path : List.of("/api/v1/transactions?", "/api/v1/transactions/count?")) {
            var response = get(path + query, person.auth());
            assertThat(response.statusCode()).as(response.body()).isEqualTo(400);
            assertThat(body(response).path("errors").get(0).path("field").asString()).as(response.body())
                    .isEqualTo(field);
        }
    }

    @Test
    void searchMatchesMerchantDescriptionAndNotesIgnoringCase() throws Exception {
        assertThat(names("search=" + q("café"))).containsExactly("lunch");
        assertThat(names("search=" + q("CORNER"))).containsExactly("lunch");
        assertThat(names("search=" + q("BIRTHDAY"))).containsExactly("cake");
        assertThat(names("search=" + q("dinner"))).containsExactly("dinner");
    }

    @Test
    void searchMatchesAnExactAmount() throws Exception {
        assertThat(names("search=" + q("₹1,250.50"))).containsExactly("cake");
        assertThat(names("search=" + q("1250.5"))).containsExactly("cake");
        assertThat(names("search=" + q("250"))).containsExactly("lunch");
    }

    @Test
    void searchTreatsWildcardsAsText() throws Exception {
        assertThat(names("search=" + q("50%"))).containsExactly("sale");
        assertThat(names("search=" + q("_"))).isEmpty();
        assertThat(names("search=" + q("\\"))).isEmpty();
    }

    @Test
    void eachFilterAlone() throws Exception {
        assertThat(names("from=2026-12-01&to=2026-12-31"))
                .containsExactlyInAnyOrder("lunch", "metro", "move", "cake", "pay", "sale");
        assertThat(names("to=2026-11-30")).containsExactlyInAnyOrder("dinner", "bus");
        assertThat(names("type=transfer")).containsExactly("move");
        assertThat(names("type=income")).containsExactly("pay");
        assertThat(names("categoryId=" + food + "&categoryId=" + groceries))
                .containsExactlyInAnyOrder("lunch", "cake", "sale", "dinner");
        assertThat(names("accountId=" + cash)).containsExactlyInAnyOrder("lunch", "metro", "move", "sale", "dinner");
        assertThat(names("amountFrom=100&amountTo=600")).containsExactlyInAnyOrder("lunch", "sale", "dinner");
    }

    @Test
    void filtersTogether() throws Exception {
        assertThat(names("type=expense&accountId=" + cash + "&amountFrom=100&amountTo=500&from=2026-12-01&to=2026-12-31"))
                .containsExactlyInAnyOrder("lunch", "sale");
    }

    @Test
    void newestFirstByDefault() throws Exception {
        var names = names("sort=newest");
        assertThat(names.subList(0, 3)).containsExactlyInAnyOrder("lunch", "metro", "move");
        assertThat(names.subList(6, 8)).containsExactlyInAnyOrder("dinner", "bus");
    }

    @Test
    void sortsByAmountWithoutDayTotals() throws Exception {
        assertThat(names("sort=largest"))
                .containsExactly("pay", "move", "cake", "dinner", "sale", "lunch", "bus", "metro");
        assertThat(names("sort=smallest"))
                .containsExactly("metro", "bus", "lunch", "sale", "dinner", "cake", "move", "pay");
        assertThat(page(person, "sort=largest").path("dayTotals").size()).isZero();
        var oldest = names("sort=oldest");
        assertThat(oldest.subList(0, 2)).containsExactlyInAnyOrder("dinner", "bus");
        assertThat(page(person, "sort=oldest").path("dayTotals").size()).isPositive();
    }

    @Test
    void dayTotalsFollowTheFilters() throws Exception {
        var first = page(person, "categoryId=" + food + "&size=1&page=0");
        assertThat(first.path("items").get(0).path("id").asString()).isEqualTo(seeded.get("lunch"));
        var day = first.path("dayTotals").get(0);
        assertThat(day.path("date").asString()).isEqualTo("2026-12-30");
        assertThat(day.path("spending").asString()).isEqualTo("250.00");

        var december = page(person, "from=2026-12-15&to=2026-12-15&size=1&page=0").path("dayTotals").get(0);
        assertThat(december.path("spending").asString()).isEqualTo("1550.50");
        assertThat(december.path("income").asString()).isEqualTo("5000.00");
    }

    @Test
    void theCountMatchesTheList() throws Exception {
        for (var query : List.of("type=expense", "accountId=" + cash + "&search=" + q("café"),
                "from=2026-12-01&amountFrom=1000", "")) {
            assertThat(count(person, query)).as(query).isEqualTo(names(query).size());
        }
        assertThat(count(person, "")).isEqualTo(8);
    }

    @Test
    void deletedTransactionsAreLeftOut() throws Exception {
        assertThat(delete(person, seeded.get("lunch")).statusCode()).isEqualTo(200);
        assertThat(names("search=" + q("café"))).isEmpty();
        assertThat(count(person, "")).isEqualTo(7);
    }

    @Test
    void searchAndCountAreIsolated() throws Exception {
        var other = register();
        assertThat(page(other, "search=" + q("Corner")).path("items").size()).isZero();
        assertThat(count(other, "search=" + q("Corner"))).isZero();
        assertThat(page(other, "accountId=" + cash).path("items").size()).isZero();
        assertThat(count(other, "accountId=" + cash)).isZero();
        assertThat(count(other, "categoryId=" + food)).isZero();
    }

    @Test
    void badFiltersAreRefusedByName() throws Exception {
        expectField("type=refund", "type");
        expectField("amountFrom=abc", "amountFrom");
        expectField("amountTo=1.234", "amountTo");
        expectField("amountFrom=500&amountTo=100", "amountTo");
        expectField("from=2026-12-31&to=2026-12-01", "to");
        expectField("from=yesterday", "from");
        expectField("sort=random", "sort");
        expectField("categoryId=nope", "categoryId");
        expectField("accountId=nope", "accountId");
    }
}
