package app.spendly.user;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class PasswordResetTest extends UserTestSupport {

    static final String NEW_PASSWORD = "harbour-maple-77";

    java.net.http.HttpResponse<String> requestReset(String email) throws Exception {
        return post("/api/v1/auth/password-reset/request", "{\"email\":\"" + email + "\"}");
    }

    java.net.http.HttpResponse<String> confirm(String email, String code, String password) throws Exception {
        return post("/api/v1/auth/password-reset/confirm",
                "{\"email\":\"" + email + "\",\"code\":\"" + code + "\",\"newPassword\":\"" + password + "\"}");
    }

    @Test
    void unknownAndKnownEmailsGetTheSameAnswer() throws Exception {
        var person = register();
        var known = requestReset(person.email());
        var unknown = requestReset(uniqueEmail());

        assertThat(known.statusCode()).isEqualTo(202);
        assertThat(unknown.statusCode()).isEqualTo(202);
        assertThat(known.body()).isEqualTo(unknown.body());
    }

    @Test
    void theCodeSetsANewPasswordAndEndsEveryLogin() throws Exception {
        var person = register();
        requestReset(person.email());
        var mail = emails.to(person.email()).getLast();
        assertThat(mail.subject()).contains("Reset");

        assertThat(confirm(person.email(), emails.latestCode(person.email()), NEW_PASSWORD).statusCode()).isEqualTo(204);
        assertThat(login(person.email(), PASSWORD)).isEqualTo(401);
        assertThat(login(person.email(), NEW_PASSWORD)).isEqualTo(200);
        assertThat(refresh(person.refresh())).isEqualTo(401);
    }

    @Test
    void wrongCodesAndUnknownEmailsFailTheSameWay() throws Exception {
        var person = register();
        requestReset(person.email());
        var code = emails.latestCode(person.email());

        expectCode(confirm(person.email(), code.equals("000000") ? "111111" : "000000", NEW_PASSWORD), 400, "invalid_code");
        expectCode(confirm(uniqueEmail(), code, NEW_PASSWORD), 400, "invalid_code");
        assertThat(login(person.email(), PASSWORD)).isEqualTo(200);
    }

    @Test
    void theEmailConfirmationCodeCannotResetThePassword() throws Exception {
        var person = register();
        var verifyCode = emails.latestCode(person.email());
        expectCode(confirm(person.email(), verifyCode, NEW_PASSWORD), 400, "invalid_code");
    }

    @Test
    void theNewPasswordFollowsTheRules() throws Exception {
        var person = register();
        requestReset(person.email());
        var response = confirm(person.email(), emails.latestCode(person.email()), "password123");
        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(body(response).path("errors").get(0).path("field").asString()).isEqualTo("newPassword");
    }
}
