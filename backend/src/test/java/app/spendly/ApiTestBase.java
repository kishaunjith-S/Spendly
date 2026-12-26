package app.spendly;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Starts the real backend on a random port, connected to a real PostgreSQL in Docker.
 * Tests talk to it over HTTP, exactly as the apps will.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
// All tests share one network address, so the per-address limits are raised. RateLimitTest
// overrides these with the real limits.
@TestPropertySource(properties = {"spendly.limits.login-per-minute=10000",
        "spendly.limits.registrations-per-hour=10000", "spendly.limits.codes-per-15-minutes=10000"})
public abstract class ApiTestBase {

    // One database for the whole test run. Starting a container takes a few seconds.
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:19-alpine");

    static {
        POSTGRES.start();
    }

    /** The same variables the backend reads in production, so the tests cover that path too. */
    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("DATABASE_URL", POSTGRES::getJdbcUrl);
        registry.add("DATABASE_USER", POSTGRES::getUsername);
        registry.add("DATABASE_PASSWORD", POSTGRES::getPassword);
        registry.add("JWT_SECRET", () -> TEST_JWT_SECRET);
    }

    /** A test-only signing key. Real keys come from the environment and are never committed. */
    public static final String TEST_JWT_SECRET = "test-only-signing-key-0123456789-abcdefghij";

    @Value("${local.server.port}")
    int port;

    private final HttpClient http = HttpClient.newHttpClient();

    protected HttpResponse<String> get(String path, String... headers) throws Exception {
        return send(HttpRequest.newBuilder(uri(path)).GET(), headers);
    }

    protected HttpResponse<String> send(HttpRequest.Builder request, String... headers) throws Exception {
        if (headers.length > 0) request.headers(headers);
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    protected HttpResponse<String> post(String path, String json, String... headers) throws Exception {
        return send(HttpRequest.newBuilder(uri(path)).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json)), headers);
    }

    protected HttpResponse<String> method(String method, String path, String json, String... headers) throws Exception {
        var body = json == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(json);
        var request = HttpRequest.newBuilder(uri(path)).method(method, body);
        if (json != null) request.header("Content-Type", "application/json");
        return send(request, headers);
    }

    /** An email no other test uses, since all tests share one database. */
    protected static String uniqueEmail() {
        return "user-" + java.util.UUID.randomUUID() + "@example.test";
    }

    protected static String bearer(String accessToken) {
        return "Bearer " + accessToken;
    }

    protected URI uri(String path) {
        return URI.create("http://localhost:" + port + path);
    }

    /**
     * Waits for a line to reach the captured log. The request log is written after the response
     * is sent, so a test that checks straight away can look before the line exists.
     */
    protected static void awaitLog(org.springframework.boot.test.system.CapturedOutput output, String text) {
        org.awaitility.Awaitility.await().atMost(java.time.Duration.ofSeconds(5))
                .untilAsserted(() -> org.assertj.core.api.Assertions.assertThat(output.getAll()).contains(text));
    }
}
