package app.spendly.user;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;

import app.spendly.ApiTestBase;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@ExtendWith(OutputCaptureExtension.class)
class AuthTest extends ApiTestBase {

    static final String PASSWORD = "lighthouse-fern-42";

    @Autowired
    JsonMapper json;

    @Autowired
    JwtEncoder jwtEncoder;

    JsonNode body(java.net.http.HttpResponse<String> response) {
        return json.readTree(response.body());
    }

    JsonNode register(String email) throws Exception {
        var response = post("/api/v1/auth/register",
                "{\"name\":\"Meera\",\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}");
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        return body(response);
    }

    JsonNode login(String email, String password, int expectedStatus) throws Exception {
        var response = post("/api/v1/auth/login", "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}");
        assertThat(response.statusCode()).as(response.body()).isEqualTo(expectedStatus);
        return body(response);
    }

    @Test
    void registerReturnsTokensAndProfile() throws Exception {
        var email = uniqueEmail();
        var result = register("  " + email.toUpperCase() + " ");

        assertThat(result.path("accessToken").asString()).isNotBlank();
        assertThat(result.path("refreshToken").asString()).hasSizeGreaterThanOrEqualTo(40);
        assertThat(result.path("expiresIn").asInt()).isEqualTo(900);
        assertThat(result.path("user").path("email").asString()).isEqualTo(email);
        assertThat(result.path("user").path("name").asString()).isEqualTo("Meera");
        assertThat(result.path("user").path("emailVerified").asBoolean()).isFalse();
        assertThat(result.path("user").path("timeZone").asString()).isEqualTo("Asia/Kolkata");
        assertThat(result.toString()).doesNotContainIgnoringCase("password");
    }

    @Test
    void registeringATakenEmailIsRefusedIgnoringCase() throws Exception {
        var email = uniqueEmail();
        register(email);
        var response = post("/api/v1/auth/register",
                "{\"name\":\"Other\",\"email\":\"" + email.toUpperCase() + "\",\"password\":\"" + PASSWORD + "\"}");

        assertThat(response.statusCode()).isEqualTo(409);
        assertThat(body(response).path("code").asString()).isEqualTo("email_taken");
    }

    @Test
    void registrationChecksEachField() throws Exception {
        var response = post("/api/v1/auth/register", "{\"name\":\"\",\"email\":\"not-an-email\",\"password\":\"short\"}");

        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(body(response).path("errors").findValuesAsString("field"))
                .containsExactlyInAnyOrder("name", "email", "password");
    }

    @Test
    void commonPasswordsAreRefused() throws Exception {
        var response = post("/api/v1/auth/register",
                "{\"name\":\"Meera\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"password123\"}");

        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(body(response).path("errors").get(0).path("field").asString()).isEqualTo("password");
    }

    @Test
    void loginGivesTokensThatOpenTheProfile() throws Exception {
        var email = uniqueEmail();
        register(email);
        var tokens = login(email.toUpperCase(), PASSWORD, 200);

        var me = get("/api/v1/me", "Authorization", bearer(tokens.path("accessToken").asString()));
        assertThat(me.statusCode()).isEqualTo(200);
        assertThat(body(me).path("email").asString()).isEqualTo(email);
    }

    @Test
    void wrongPasswordAndUnknownEmailLookTheSame() throws Exception {
        var email = uniqueEmail();
        register(email);
        var wrongPassword = login(email, "not-the-password", 401);
        var unknownEmail = login(uniqueEmail(), PASSWORD, 401);

        for (var result : new JsonNode[] {wrongPassword, unknownEmail}) {
            assertThat(result.path("code").asString()).isEqualTo("invalid_login");
        }
        assertThat(wrongPassword.path("title")).isEqualTo(unknownEmail.path("title"));
        assertThat(wrongPassword.path("detail")).isEqualTo(unknownEmail.path("detail"));
    }

    @Test
    void tamperedAndExpiredTokensAreRefused() throws Exception {
        var access = register(uniqueEmail()).path("accessToken").asString();
        var tampered = access.substring(0, access.length() - 4) + "abcd";
        assertThat(get("/api/v1/me", "Authorization", bearer(tampered)).statusCode()).isEqualTo(401);

        var past = Instant.now().minusSeconds(3600);
        var claims = JwtClaimsSet.builder().subject(UUID.randomUUID().toString()).issuedAt(past.minusSeconds(900))
                .expiresAt(past).build();
        var expired = jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
        assertThat(get("/api/v1/me", "Authorization", bearer(expired)).statusCode()).isEqualTo(401);
    }

    @Test
    void aTokenForADeletedOrUnknownUserIsRefused() throws Exception {
        var claims = JwtClaimsSet.builder().subject(UUID.randomUUID().toString()).issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(600)).build();
        var token = jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
        assertThat(get("/api/v1/me", "Authorization", bearer(token)).statusCode()).isEqualTo(401);
    }

    @Test
    void refreshGivesNewTokensAndReusingAnOldOneEndsTheLogin() throws Exception {
        var first = register(uniqueEmail()).path("refreshToken").asString();

        var second = post("/api/v1/auth/refresh", "{\"refreshToken\":\"" + first + "\"}");
        assertThat(second.statusCode()).isEqualTo(200);
        var secondRefresh = body(second).path("refreshToken").asString();
        assertThat(secondRefresh).isNotEqualTo(first);
        assertThat(body(second).path("accessToken").asString()).isNotBlank();

        // Someone replays the first token: the whole login ends, including the newer token.
        assertThat(post("/api/v1/auth/refresh", "{\"refreshToken\":\"" + first + "\"}").statusCode()).isEqualTo(401);
        assertThat(post("/api/v1/auth/refresh", "{\"refreshToken\":\"" + secondRefresh + "\"}").statusCode())
                .isEqualTo(401);
    }

    @Test
    void unknownRefreshTokensAreRefused() throws Exception {
        assertThat(post("/api/v1/auth/refresh", "{\"refreshToken\":\"made-up-token\"}").statusCode()).isEqualTo(401);
    }

    @Test
    void logoutEndsThatLoginOnly() throws Exception {
        var email = uniqueEmail();
        var phone = register(email).path("refreshToken").asString();
        var tablet = login(email, PASSWORD, 200).path("refreshToken").asString();

        assertThat(post("/api/v1/auth/logout", "{\"refreshToken\":\"" + phone + "\"}").statusCode()).isEqualTo(204);
        assertThat(post("/api/v1/auth/refresh", "{\"refreshToken\":\"" + phone + "\"}").statusCode()).isEqualTo(401);
        assertThat(post("/api/v1/auth/refresh", "{\"refreshToken\":\"" + tablet + "\"}").statusCode()).isEqualTo(200);
    }

    @Test
    void logoutWithAnUnknownTokenStillSucceeds() throws Exception {
        assertThat(post("/api/v1/auth/logout", "{\"refreshToken\":\"made-up-token\"}").statusCode()).isEqualTo(204);
    }

    @Test
    void secretsNeverReachTheLogs(CapturedOutput output) throws Exception {
        var email = uniqueEmail();
        var refresh = register(email).path("refreshToken").asString();
        login(email, PASSWORD, 200);

        awaitLog(output, "POST /api/v1/auth/login 200"); // the log is complete before it is checked
        assertThat(output.getAll()).doesNotContain(PASSWORD, refresh, email);
    }
}
