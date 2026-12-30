package app.spendly.user;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

/** Uses the real limits; other tests raise them, since they all share one address. */
@TestPropertySource(properties = {"spendly.limits.login-per-minute=10", "spendly.limits.codes-per-15-minutes=3"})
class RateLimitTest extends UserTestSupport {

    @Test
    void theEleventhLoginInAMinuteWaits() throws Exception {
        var email = uniqueEmail();
        for (int i = 0; i < 10; i++) assertThat(login(email, "wrong-password-x")).isEqualTo(401);

        var response = post("/api/v1/auth/login", "{\"email\":\"" + email + "\",\"password\":\"wrong-password-x\"}");
        expectCode(response, 429, "too_many_requests");
        assertThat(response.headers().firstValue("Retry-After")).isPresent();
    }

    @Test
    void theFourthResetCodeIn15MinutesWaits() throws Exception {
        var email = uniqueEmail();
        for (int i = 0; i < 3; i++) {
            assertThat(post("/api/v1/auth/password-reset/request", "{\"email\":\"" + email + "\"}").statusCode())
                    .isEqualTo(202);
        }
        expectCode(post("/api/v1/auth/password-reset/request", "{\"email\":\"" + email + "\"}"), 429,
                "too_many_requests");
    }
}
