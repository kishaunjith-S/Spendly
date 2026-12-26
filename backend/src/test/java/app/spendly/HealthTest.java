package app.spendly;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class HealthTest extends ApiTestBase {

    @Test
    void healthIsUpWithDatabase() throws Exception {
        var response = get("/api/v1/health");

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).isEqualTo("{\"status\":\"UP\"}");
    }

    @Test
    void otherActuatorAddressesAreNotPublished() throws Exception {
        assertThat(get("/api/v1").statusCode()).isNotEqualTo(200);
        assertThat(get("/api/v1/env").statusCode()).isNotEqualTo(200);
        assertThat(get("/api/v1/health/db").statusCode()).isNotEqualTo(200);
    }
}
