package app.spendly.category;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import app.spendly.user.UserTestSupport;
import tools.jackson.databind.JsonNode;

/** Adding, editing, archiving and restoring a person's own categories (spec section 5, 6b). */
class CategoryManageTest extends UserTestSupport {

    JsonNode list(Person person, String query) throws Exception {
        var response = get("/api/v1/categories" + query, person.auth());
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        return body(response).path("categories");
    }

    JsonNode find(Person person, String name, String kind) throws Exception {
        for (var c : list(person, "?includeArchived=true")) {
            if (c.path("name").asString().equals(name) && c.path("kind").asString().equals(kind)) return c;
        }
        return null;
    }

    HttpResponse<String> add(Person person, String kind, String name, String icon, String colour) throws Exception {
        return post("/api/v1/categories", """
                {"kind":"%s","name":"%s","icon":"%s","colour":"%s"}""".formatted(kind, name, icon, colour), person.auth());
    }

    JsonNode added(Person person, String kind, String name) throws Exception {
        var response = add(person, kind, name, "pets", "teal");
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        return body(response);
    }

    HttpResponse<String> edit(Person person, String id, String name, String icon, String colour, long version)
            throws Exception {
        return method("PUT", "/api/v1/categories/" + id, """
                {"name":"%s","icon":"%s","colour":"%s","version":%d}""".formatted(name, icon, colour, version),
                person.auth());
    }

    HttpResponse<String> archive(Person person, String id) throws Exception {
        return post("/api/v1/categories/" + id + "/archive", "", person.auth());
    }

    HttpResponse<String> restore(Person person, String id) throws Exception {
        return post("/api/v1/categories/" + id + "/restore", "", person.auth());
    }

    void expectField(HttpResponse<String> response, String field) throws Exception {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(400);
        assertThat(body(response).path("errors").get(0).path("field").asString()).as(response.body()).isEqualTo(field);
    }

    @Test
    void aNewCategoryGoesAtTheEndOfItsKind() throws Exception {
        var person = register();
        var pets = added(person, "expense", "Pets");

        assertThat(pets.path("position").asInt()).isEqualTo(16);
        assertThat(pets.path("fallback").asBoolean()).isFalse();
        assertThat(pets.path("archived").asBoolean()).isFalse();
        assertThat(pets.path("icon").asString()).isEqualTo("pets");
        assertThat(pets.path("colour").asString()).isEqualTo("teal");
        String last = null;
        for (var c : list(person, "")) if (c.path("kind").asString().equals("expense")) last = c.path("name").asString();
        assertThat(last).isEqualTo("Pets");
    }

    @Test
    void namesAreTrimmed() throws Exception {
        var person = register();
        assertThat(added(person, "expense", "  Pets  ").path("name").asString()).isEqualTo("Pets");
    }

    @Test
    void namesAreUniqueIgnoringCase() throws Exception {
        var person = register();
        expectField(add(person, "expense", "food", "food", "blue"), "name");
        var groceries = find(person, "Groceries", "expense");
        expectField(edit(person, groceries.path("id").asString(), "FOOD", "groceries", "green",
                groceries.path("version").asLong()), "name");

        var pets = added(person, "expense", "Pets").path("id").asString();
        assertThat(archive(person, pets).statusCode()).isEqualTo(200);
        added(person, "expense", "pets");
        var clash = restore(person, pets);
        assertThat(clash.statusCode()).as(clash.body()).isEqualTo(409);
        assertThat(body(clash).path("code").asString()).isEqualTo("name_taken");
        assertThat(body(clash).path("title").asString()).isEqualTo("You already have a category with this name");

        assertThat(add(person, "income", "Food", "food", "blue").statusCode()).isEqualTo(201);
    }

    @Test
    void nameIconAndColourAreChecked() throws Exception {
        var person = register();
        expectField(add(person, "expense", "  ", "pets", "teal"), "name");
        expectField(add(person, "expense", "x".repeat(31), "pets", "teal"), "name");
        expectField(add(person, "expense", "Pets", "Food!", "teal"), "icon");
        expectField(add(person, "expense", "Pets", "pets", "pink"), "colour");
        expectField(add(person, "transfer", "Pets", "pets", "teal"), "kind");
        assertThat(add(person, "expense", "x".repeat(30), "pets", "teal").statusCode()).isEqualTo(201);
    }

    @Test
    void editingChangesNameIconAndColourButNotKind() throws Exception {
        var person = register();
        var food = find(person, "Food", "expense");
        var id = food.path("id").asString();
        var response = method("PUT", "/api/v1/categories/" + id, """
                {"name":"Eating out","icon":"coffee","colour":"coral","kind":"income","version":%d}"""
                .formatted(food.path("version").asLong()), person.auth());

        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        var saved = body(response);
        assertThat(saved.path("name").asString()).isEqualTo("Eating out");
        assertThat(saved.path("icon").asString()).isEqualTo("coffee");
        assertThat(saved.path("colour").asString()).isEqualTo("coral");
        assertThat(saved.path("kind").asString()).isEqualTo("expense");
        assertThat(saved.path("version").asLong()).isEqualTo(food.path("version").asLong() + 1);

        var stale = edit(person, id, "Food", "food", "blue", food.path("version").asLong());
        assertThat(stale.statusCode()).isEqualTo(409);
        assertThat(body(stale).path("code").asString()).isEqualTo("conflict");

        var noVersion = method("PUT", "/api/v1/categories/" + id, """
                {"name":"Food","icon":"food","colour":"blue"}""", person.auth());
        expectField(noVersion, "version");
    }

    @Test
    void archivingHidesItFromPickersButPastTransactionsKeepIt() throws Exception {
        var person = register();
        var groceries = find(person, "Groceries", "expense").path("id").asString();
        String cash = null;
        for (var a : body(get("/api/v1/accounts", person.auth())).path("accounts")) cash = a.path("id").asString();
        var today = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Kolkata")).toString();
        var expense = """
                {"id":"%s","type":"expense","amount":"10","categoryId":"%s","accountId":"%s",
                 "occurredAt":"%sT12:00:00Z","localDate":"%s","timeZone":"Asia/Kolkata"}""";
        var first = post("/api/v1/transactions", expense.formatted(UUID.randomUUID(), groceries, cash, today, today),
                person.auth());
        assertThat(first.statusCode()).isEqualTo(201);

        var archived = archive(person, groceries);
        assertThat(archived.statusCode()).as(archived.body()).isEqualTo(200);
        assertThat(body(archived).path("archived").asBoolean()).isTrue();
        assertThat(archive(person, groceries).statusCode()).isEqualTo(200);

        for (var c : list(person, "")) assertThat(c.path("id").asString()).isNotEqualTo(groceries);
        assertThat(find(person, "Groceries", "expense").path("archived").asBoolean()).isTrue();
        var past = body(get("/api/v1/transactions/" + body(first).path("id").asString(), person.auth()));
        assertThat(past.path("categoryId").asString()).isEqualTo(groceries);
        assertThat(post("/api/v1/transactions", expense.formatted(UUID.randomUUID(), groceries, cash, today, today),
                person.auth()).statusCode()).isEqualTo(201);

        var restored = restore(person, groceries);
        assertThat(restored.statusCode()).isEqualTo(200);
        assertThat(body(restored).path("archived").asBoolean()).isFalse();
        assertThat(restore(person, groceries).statusCode()).isEqualTo(200);
    }

    @Test
    void theOtherCategoriesCantBeArchived() throws Exception {
        var person = register();
        for (var kind : new String[] {"expense", "income"}) {
            var response = archive(person, find(person, "Other", kind).path("id").asString());
            assertThat(response.statusCode()).as(response.body()).isEqualTo(409);
            assertThat(body(response).path("code").asString()).isEqualTo("cannot_archive");
            assertThat(body(response).path("title").asString()).isEqualTo("The Other category stays");
        }
        assertThat(find(person, "Other", "expense").path("archived").asBoolean()).isFalse();
    }

    @Test
    void categoriesAreIsolatedForEveryAction() throws Exception {
        var a = register();
        var b = register();
        var food = find(a, "Food", "expense");
        var id = food.path("id").asString();

        assertThat(edit(b, id, "Mine", "food", "blue", food.path("version").asLong()).statusCode()).isEqualTo(404);
        assertThat(archive(b, id).statusCode()).isEqualTo(404);
        assertThat(restore(b, id).statusCode()).isEqualTo(404);
        assertThat(archive(b, "not-an-id").statusCode()).isEqualTo(404);

        var after = find(a, "Food", "expense");
        assertThat(after.path("name").asString()).isEqualTo("Food");
        assertThat(after.path("archived").asBoolean()).isFalse();
        assertThat(after.path("version").asLong()).isEqualTo(food.path("version").asLong());
    }
}
