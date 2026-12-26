package app.spendly;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

class MigrationTest extends ApiTestBase {

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void citextExtensionIsEnabled() {
        var count = jdbc.queryForObject("select count(*) from pg_extension where extname = 'citext'", Integer.class);
        assertThat(count).isEqualTo(1);
    }

    @Test
    void firstMigrationIsRecorded() {
        var version = jdbc.queryForObject(
                "select version from flyway_schema_history where success order by installed_rank limit 1", String.class);
        assertThat(version).isEqualTo("1");
    }
}
