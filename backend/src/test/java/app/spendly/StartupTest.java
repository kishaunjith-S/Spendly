package app.spendly;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;

class StartupTest {

    @Test
    void startupFailsWithoutDatabasePassword() {
        var app = new SpringApplicationBuilder(SpendlyApplication.class)
                .properties("DATABASE_URL=jdbc:postgresql://localhost:1/none", "DATABASE_USER=nobody",
                        "JWT_SECRET=" + ApiTestBase.TEST_JWT_SECRET, "server.port=0");

        assertThatThrownBy(app::run).hasStackTraceContaining("DATABASE_PASSWORD");
    }

    @Test
    void startupFailsWithoutJwtSecret() {
        var app = new SpringApplicationBuilder(SpendlyApplication.class).properties(
                "DATABASE_URL=jdbc:postgresql://localhost:1/none", "DATABASE_USER=nobody", "DATABASE_PASSWORD=x",
                "server.port=0");

        assertThatThrownBy(app::run).hasStackTraceContaining("JWT_SECRET");
    }

    @Test
    void startupFailsWithShortJwtSecret() {
        var app = new SpringApplicationBuilder(SpendlyApplication.class).properties(
                "DATABASE_URL=jdbc:postgresql://localhost:1/none", "DATABASE_USER=nobody", "DATABASE_PASSWORD=x",
                "JWT_SECRET=too-short", "server.port=0");

        assertThatThrownBy(app::run).hasStackTraceContaining("JWT_SECRET must be at least 32");
    }
}
