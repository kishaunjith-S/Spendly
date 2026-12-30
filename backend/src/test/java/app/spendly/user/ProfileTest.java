package app.spendly.user;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

class ProfileTest extends UserTestSupport {

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void nameAndTimeZoneCanChange() throws Exception {
        var person = register();
        var response = method("PATCH", "/api/v1/me", "{\"name\":\"Meera K\",\"timeZone\":\"Asia/Dubai\"}", person.auth());

        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        assertThat(body(response).path("name").asString()).isEqualTo("Meera K");
        assertThat(body(response).path("timeZone").asString()).isEqualTo("Asia/Dubai");
    }

    @Test
    void anUnknownTimeZoneIsRefused() throws Exception {
        var person = register();
        var response = method("PATCH", "/api/v1/me", "{\"timeZone\":\"Mars/Olympus\"}", person.auth());
        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(body(response).path("errors").get(0).path("field").asString()).isEqualTo("timeZone");
    }

    @Test
    void changingThePasswordNeedsTheCurrentOneAndEndsOtherLogins() throws Exception {
        var person = register();
        var wrong = post("/api/v1/me/password",
                "{\"currentPassword\":\"not-it-at-all\",\"newPassword\":\"harbour-maple-77\"}", person.auth());
        assertThat(wrong.statusCode()).isEqualTo(400);
        assertThat(body(wrong).path("errors").get(0).path("field").asString()).isEqualTo("currentPassword");

        var changed = post("/api/v1/me/password",
                "{\"currentPassword\":\"" + PASSWORD + "\",\"newPassword\":\"harbour-maple-77\"}", person.auth());
        assertThat(changed.statusCode()).isEqualTo(200);
        assertThat(refresh(person.refresh())).isEqualTo(401);
        assertThat(refresh(body(changed).path("refreshToken").asString())).isEqualTo(200);
        assertThat(login(person.email(), "harbour-maple-77")).isEqualTo(200);
    }

    @Test
    void deletingNeedsThePassword() throws Exception {
        var person = register();
        var response = method("DELETE", "/api/v1/me", "{\"password\":\"not-it-at-all\"}", person.auth());
        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(login(person.email(), PASSWORD)).isEqualTo(200);
    }

    @Test
    void deletingRemovesEverythingAndEndsEveryLogin() throws Exception {
        var person = register();
        var response = method("DELETE", "/api/v1/me", "{\"password\":\"" + PASSWORD + "\"}", person.auth());

        assertThat(response.statusCode()).isEqualTo(204);
        assertThat(get("/api/v1/me", person.auth()).statusCode()).isEqualTo(401);
        assertThat(refresh(person.refresh())).isEqualTo(401);
        assertThat(login(person.email(), PASSWORD)).isEqualTo(401);
        for (var table : new String[] {"refresh_tokens", "one_time_codes"}) {
            var left = jdbc.queryForObject("select count(*) from " + table + " t where not exists "
                    + "(select 1 from users u where u.id = t.user_id)", Integer.class);
            assertThat(left).as(table).isZero();
        }
        assertThat(jdbc.queryForObject("select count(*) from users where email = ?", Integer.class, person.email()))
                .isZero();
    }

    @Test
    void oneUserCannotSeeAnother() throws Exception {
        var meera = register();
        var arjun = register();
        assertThat(body(get("/api/v1/me", arjun.auth())).path("email").asString()).isEqualTo(arjun.email());
        assertThat(get("/api/v1/me", arjun.auth()).body()).doesNotContain(meera.email());
    }
}
