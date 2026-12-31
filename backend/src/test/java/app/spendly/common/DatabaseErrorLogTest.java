package app.spendly.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.SQLException;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockHttpServletRequest;

/** A database refusal can quote the whole row, amount and merchant included: none of that may reach the log. */
@ExtendWith(OutputCaptureExtension.class)
class DatabaseErrorLogTest {

    @Test
    void aDatabaseRefusalIsLoggedWithoutTheRowItQuotes(CapturedOutput output) {
        var row = new SQLException("new row violates check constraint. Failing row contains (250.00, Corner Café)", "23514");
        var ex = new DataIntegrityViolationException("could not execute statement [Failing row contains (250.00, Corner Café)]", row);

        var response = new ApiExceptionHandler().unexpected(ex, new MockHttpServletRequest());

        assertThat(response.getStatusCode().value()).isEqualTo(500);
        assertThat(output.getAll()).contains("23514").doesNotContain("Corner Café").doesNotContain("250.00");
    }
}
