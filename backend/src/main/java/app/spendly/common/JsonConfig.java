package app.spendly.common;

import java.math.BigDecimal;

import com.fasterxml.jackson.annotation.JsonFormat;

import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tools.jackson.core.JsonParser;
import tools.jackson.core.JsonToken;
import tools.jackson.core.StreamWriteFeature;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.ValueDeserializer;
import tools.jackson.databind.module.SimpleModule;

/**
 * Amounts are written as text, such as "250.00". JavaScript turns JSON numbers into
 * floating point, which can't hold every decimal exactly, so text keeps the apps exact. They are
 * read only as text too: an amount sent as a JSON number may already have lost a paisa.
 */
@Configuration(proxyBeanMethods = false)
class JsonConfig {

    @Bean
    JsonMapperBuilderCustomizer amountsAsText() {
        return builder -> builder
                .withConfigOverride(BigDecimal.class,
                        override -> override.setFormat(JsonFormat.Value.forShape(JsonFormat.Shape.STRING)))
                // 1E+5 becomes "100000", never scientific notation.
                .enable(StreamWriteFeature.WRITE_BIGDECIMAL_AS_PLAIN)
                .addModule(new SimpleModule("amounts-as-text").addDeserializer(BigDecimal.class, new AmountReader()));
    }

    static final String AMOUNT_AS_TEXT = "Send amounts as text, such as \"250.00\".";

    /** Accepts "250.00" and refuses 250.00, so no amount ever passes through floating point. */
    static class AmountReader extends ValueDeserializer<BigDecimal> {
        @Override
        public BigDecimal deserialize(JsonParser parser, DeserializationContext context) {
            if (parser.currentToken() == JsonToken.VALUE_STRING) {
                try {
                    return new BigDecimal(parser.getString().trim());
                } catch (NumberFormatException e) {
                    // falls through to the same answer as a number
                }
            }
            return context.reportInputMismatch(BigDecimal.class, AMOUNT_AS_TEXT);
        }
    }
}
