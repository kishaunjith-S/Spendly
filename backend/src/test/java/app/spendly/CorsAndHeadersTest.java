package app.spendly;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

@TestPropertySource(properties = "CORS_ALLOWED_ORIGINS=http://localhost:5173,https://app.example.test")
class CorsAndHeadersTest extends ApiTestBase {

    private HttpResponse<String> preflight(String origin) throws Exception {
        return send(HttpRequest.newBuilder(uri("/api/v1/health"))
                .method("OPTIONS", HttpRequest.BodyPublishers.noBody())
                .header("Origin", origin)
                .header("Access-Control-Request-Method", "GET"));
    }

    @Test
    void allowedOriginsGetCorsHeaders() throws Exception {
        for (var origin : new String[] {"http://localhost:5173", "https://app.example.test"}) {
            var response = preflight(origin);
            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.headers().firstValue("Access-Control-Allow-Origin")).hasValue(origin);
        }
    }

    @Test
    void otherOriginsAreRefused() throws Exception {
        var response = preflight("https://evil.example.test");
        assertThat(response.statusCode()).isEqualTo(403);
        assertThat(response.headers().firstValue("Access-Control-Allow-Origin")).isEmpty();
    }

    @Test
    void appsCanReadTheRequestId() throws Exception {
        var response = get("/api/v1/health", "Origin", "http://localhost:5173");
        assertThat(response.headers().firstValue("Access-Control-Expose-Headers"))
                .hasValueSatisfying(value -> assertThat(value).contains("X-Request-Id"));
    }

    @Test
    void securityHeadersArePresent() throws Exception {
        var headers = get("/api/v1/health").headers();
        assertThat(headers.firstValue("X-Content-Type-Options")).hasValue("nosniff");
        assertThat(headers.firstValue("Referrer-Policy")).hasValue("no-referrer");
        assertThat(headers.firstValue("Cache-Control")).hasValueSatisfying(value -> assertThat(value).contains("no-store"));
    }
}
