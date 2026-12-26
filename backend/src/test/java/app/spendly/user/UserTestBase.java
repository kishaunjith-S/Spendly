package app.spendly.user;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;

import org.springframework.beans.factory.annotation.Autowired;

import app.spendly.ApiTestBase;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Helpers for tests that need a registered person. */
abstract class UserTestBase extends ApiTestBase {

    static final String PASSWORD = "lighthouse-fern-42";

    @Autowired
    JsonMapper json;

    @Autowired
    RecordingEmailSender emails;

    record Person(String email, String access, String refresh) {
        String[] auth() {
            return new String[] {"Authorization", bearer(access)};
        }
    }

    JsonNode body(HttpResponse<String> response) {
        return json.readTree(response.body());
    }

    Person register() throws Exception {
        var email = uniqueEmail();
        var response = post("/api/v1/auth/register",
                "{\"name\":\"Meera\",\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}");
        assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
        var tokens = body(response);
        return new Person(email, tokens.path("accessToken").asString(), tokens.path("refreshToken").asString());
    }

    int login(String email, String password) throws Exception {
        return post("/api/v1/auth/login", "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}").statusCode();
    }

    int refresh(String refreshToken) throws Exception {
        return post("/api/v1/auth/refresh", "{\"refreshToken\":\"" + refreshToken + "\"}").statusCode();
    }

    void expectCode(HttpResponse<String> response, int status, String code) {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
        assertThat(body(response).path("code").asString()).isEqualTo(code);
    }
}
