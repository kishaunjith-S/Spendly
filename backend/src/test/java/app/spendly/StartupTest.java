package app.spendly;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;

class StartupTest {

    @Test
    void startupFailsWithoutDatabasePassword() {
        var app = new SpringApplicationBuilder(SpendlyApplication.class)
                .properties("DATABASE_URL=jdbc:postgresql://localhost:1/none", "DATABASE_USER=nobody", "server.port=0");

        assertThatThrownBy(app::run).hasStackTraceContaining("DATABASE_PASSWORD");
    }
}
