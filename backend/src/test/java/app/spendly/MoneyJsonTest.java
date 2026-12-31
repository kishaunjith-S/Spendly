package app.spendly;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.net.http.HttpRequest;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.json.JsonMapper;

/** Amounts travel as text, because JavaScript numbers can't hold every decimal exactly. */
class MoneyJsonTest extends ApiTestBase {

    record Amount(BigDecimal amount) {}

    @Autowired
    JsonMapper json;

    @Test
    void amountsAreWrittenAsText() {
        assertThat(json.writeValueAsString(new Amount(new BigDecimal("1250.50")))).isEqualTo("{\"amount\":\"1250.50\"}");
    }

    @Test
    void trailingZerosAreKept() {
        assertThat(json.writeValueAsString(new Amount(new BigDecimal("250.00")))).isEqualTo("{\"amount\":\"250.00\"}");
    }

    @Test
    void largeAmountsAreNeverScientific() {
        assertThat(json.writeValueAsString(new Amount(new BigDecimal("1E+5")))).isEqualTo("{\"amount\":\"100000\"}");
    }

    @Test
    void apiResponsesUseTheSameRule() throws Exception {
        var response = send(HttpRequest.newBuilder(uri("/test/validate")).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"amount\":\"250.00\",\"name\":\"Lunch\"}")));

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.body()).contains("\"amount\":\"250.00\"");
    }

    @Test
    void amountsSentAsNumbersAreRefused() throws Exception {
        var response = send(HttpRequest.newBuilder(uri("/test/validate")).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"amount\":250.00,\"name\":\"Lunch\"}")));

        assertThat(response.statusCode()).isEqualTo(400);
        var problem = json.readTree(response.body());
        assertThat(problem.path("code").asString()).isEqualTo("validation");
        assertThat(problem.path("errors").get(0).path("field").asString()).isEqualTo("amount");
    }
}
