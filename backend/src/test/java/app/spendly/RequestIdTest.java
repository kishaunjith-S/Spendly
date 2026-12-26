package app.spendly;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ApplicationContext;
import org.springframework.security.core.userdetails.UserDetailsService;

@ExtendWith(OutputCaptureExtension.class)
class RequestIdTest extends ApiTestBase {

    @Autowired
    ApplicationContext context;

    private String idFor(String sent) throws Exception {
        var response = sent == null ? get("/api/v1/health") : get("/api/v1/health", "X-Request-Id", sent);
        return response.headers().firstValue("X-Request-Id").orElseThrow();
    }

    @Test
    void validIdIsReused() throws Exception {
        assertThat(idFor("app-7f3c-42")).isEqualTo("app-7f3c-42");
    }

    @Test
    void missingIdIsCreated() throws Exception {
        assertThat(idFor(null)).matches("[0-9a-f-]{36}");
    }

    @Test
    void unsafeOrLongIdsAreReplaced() throws Exception {
        for (var bad : new String[] {"has space", "a".repeat(65), "x<script>", "semi;colon"}) {
            var id = idFor(bad);
            assertThat(id).isNotEqualTo(bad).matches("[0-9a-f-]{36}");
        }
    }

    @Test
    void eachRequestIsLoggedWithoutPrivateDetails(CapturedOutput output) throws Exception {
        get("/api/v1/me?email=meera@example.com", "X-Request-Id", "log-check-1", "Authorization", "Bearer secret-token");

        awaitLog(output, "GET /api/v1/me 401");
        assertThat(output.getOut()).contains("log-check-1");
        assertThat(output.getOut()).doesNotContain("meera@example.com", "secret-token");
    }

    /** Spring Boot would otherwise create a default user and print its password in the log. */
    @Test
    void noDefaultUserIsCreated() {
        assertThat(context.getBeansOfType(UserDetailsService.class)).isEmpty();
    }
}
