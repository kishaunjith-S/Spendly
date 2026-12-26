package app.spendly;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

class ApiDocsTest {

    @Nested
    @TestPropertySource(properties = "API_DOCS_ENABLED=true")
    class WhenEnabled extends ApiTestBase {

        @Test
        void openApiDescriptionIsPublished() throws Exception {
            var response = get("/api/docs/openapi.json");
            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.body()).contains("\"openapi\"").contains("Spendly API");
        }

        /** /api/docs sends the browser on to the page itself; follow it and check the page loads. */
        @Test
        void documentationPageLoads() throws Exception {
            var redirect = get("/api/docs");
            assertThat(redirect.statusCode()).isEqualTo(302);
            var page = get(uri("/api/docs").resolve(redirect.headers().firstValue("Location").orElseThrow()).getRawPath());
            assertThat(page.statusCode()).isEqualTo(200);
            assertThat(page.body()).contains("swagger-ui");
        }
    }

    /** The default, so a server never publishes its API description by accident. */
    @Nested
    class WhenDisabled extends ApiTestBase {

        @Test
        void documentationIsRefused() throws Exception {
            assertThat(get("/api/docs/openapi.json").statusCode()).isEqualTo(401);
            assertThat(get("/api/swagger-ui/index.html").statusCode()).isEqualTo(401);
        }
    }
}
