package app.spendly;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class ErrorFormatTest extends ApiTestBase {

    @Autowired
    JsonMapper json;

    /** Every error must share these fields, and nothing internal may leak. */
    private JsonNode problem(HttpResponse<String> response, int status, String code, String title) {
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(response.headers().firstValue("Content-Type")).hasValueSatisfying(
                type -> assertThat(type).startsWith("application/problem+json"));
        var body = json.readTree(response.body());
        // The standard says a missing type means about:blank, and Spring leaves it out.
        assertThat(body.path("type").asString("about:blank")).isEqualTo("about:blank");
        assertThat(body.path("status").asInt()).isEqualTo(status);
        assertThat(body.path("code").asString()).isEqualTo(code);
        assertThat(body.path("title").asString()).isEqualTo(title);
        assertThat(body.path("detail").asString()).isNotBlank();
        assertThat(body.path("requestId").asString())
                .isEqualTo(response.headers().firstValue("X-Request-Id").orElseThrow());
        assertThat(response.body()).doesNotContain("Exception", "at app.", "trace", "org.springframework");
        return body;
    }

    private HttpRequest.Builder post(String path, String contentType, String body) {
        return HttpRequest.newBuilder(uri(path)).header("Content-Type", contentType)
                .POST(HttpRequest.BodyPublishers.ofString(body));
    }

    @Test
    void unknownAddressNeedsLogin() throws Exception {
        var body = problem(get("/api/v1/accounts"), 401, "unauthenticated", "Please log in");
        assertThat(body.path("instance").asString()).isEqualTo("/api/v1/accounts");
    }

    @Test
    void rootNeedsLogin() throws Exception {
        problem(get("/"), 401, "unauthenticated", "Please log in");
    }

    @Test
    void invalidFieldsAreListed() throws Exception {
        var body = problem(send(post("/test/validate", "application/json", "{\"amount\":\"-5\",\"name\":\"\"}")),
                400, "validation", "Some fields need attention");
        assertThat(body.path("errors").findValuesAsString("field")).containsExactlyInAnyOrder("amount", "name");
        assertThat(body.path("errors").get(0).path("message").asString()).isNotBlank();
    }

    @Test
    void brokenJsonIsUnreadable() throws Exception {
        problem(send(post("/test/validate", "application/json", "{\"amount\":")),
                400, "unreadable", "The request couldn't be read");
    }

    @Test
    void wrongContentTypeIsRefused() throws Exception {
        problem(send(post("/test/validate", "text/plain", "amount=5")),
                415, "unsupported_media_type", "Send JSON");
    }

    @Test
    void wrongMethodIsRefused() throws Exception {
        problem(send(HttpRequest.newBuilder(uri("/test/validate")).DELETE()),
                405, "method_not_allowed", "Not allowed here");
    }

    @Test
    void missingAddressIsNotFound() throws Exception {
        problem(get("/test/missing"), 404, "not_found", "Not found");
    }

    @Test
    void forbiddenActionIsRefused() throws Exception {
        problem(get("/test/forbidden"), 403, "forbidden", "You can't do that");
    }

    @Test
    void staleSaveIsAConflict() throws Exception {
        problem(get("/test/conflict"), 409, "conflict", "This changed somewhere else");
    }

    @Test
    void unexpectedFailureRevealsNothing() throws Exception {
        var response = get("/test/fail");
        problem(response, 500, "internal", "Something went wrong on our side");
        assertThat(response.body()).doesNotContain("secret-internal-detail", "IllegalState");
    }
}
