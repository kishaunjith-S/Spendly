package app.spendly.user;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

class EmailVerificationTest extends UserTestSupport {

    @Autowired
    JdbcTemplate jdbc;

    boolean verified(Person person) throws Exception {
        return body(get("/api/v1/me", person.auth())).path("emailVerified").asBoolean();
    }

    java.net.http.HttpResponse<String> confirm(Person person, String code) throws Exception {
        return post("/api/v1/me/email-verification/confirm", "{\"code\":\"" + code + "\"}", person.auth());
    }

    @Test
    void registrationEmailsACodeThatConfirmsTheEmail() throws Exception {
        var person = register();
        var mail = emails.to(person.email()).getLast();
        assertThat(mail.subject()).contains("Confirm");
        assertThat(mail.body()).contains("15 minutes").contains("never ask");

        assertThat(confirm(person, emails.latestCode(person.email())).statusCode()).isEqualTo(204);
        assertThat(verified(person)).isTrue();
    }

    @Test
    void aWrongCodeFailsAndTheRightOneStillWorks() throws Exception {
        var person = register();
        var code = emails.latestCode(person.email());
        expectCode(confirm(person, code.equals("000000") ? "111111" : "000000"), 400, "invalid_code");
        assertThat(confirm(person, code).statusCode()).isEqualTo(204);
    }

    @Test
    void aCodeWorksOnlyOnce() throws Exception {
        var person = register();
        var code = emails.latestCode(person.email());
        confirm(person, code);
        expectCode(confirm(person, code), 400, "invalid_code");
    }

    @Test
    void fiveWrongTriesEndTheCode() throws Exception {
        var person = register();
        var code = emails.latestCode(person.email());
        var wrong = code.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) confirm(person, wrong);
        expectCode(confirm(person, code), 400, "invalid_code");
        assertThat(verified(person)).isFalse();
    }

    @Test
    void aNewCodeReplacesTheOldOne() throws Exception {
        var person = register();
        var old = emails.latestCode(person.email());
        assertThat(post("/api/v1/me/email-verification/request", "{}", person.auth()).statusCode()).isEqualTo(204);
        var fresh = emails.latestCode(person.email());

        if (!old.equals(fresh)) expectCode(confirm(person, old), 400, "invalid_code");
        assertThat(confirm(person, fresh).statusCode()).isEqualTo(204);
    }

    @Test
    void anExpiredCodeFails() throws Exception {
        var person = register();
        jdbc.update("update one_time_codes set expires_at = now() - interval '1 minute' "
                + "where user_id = (select id from users where email = ?)", person.email());
        expectCode(confirm(person, emails.latestCode(person.email())), 400, "invalid_code");
    }

    @Test
    void codesAreStoredOnlyAsHashes() throws Exception {
        var person = register();
        var code = emails.latestCode(person.email());
        var stored = jdbc.queryForList("select code_hash from one_time_codes c join users u on u.id = c.user_id "
                + "where u.email = ?", String.class, person.email());
        assertThat(stored).isNotEmpty().allSatisfy(hash -> assertThat(hash).doesNotContain(code));
    }
}
