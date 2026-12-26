package app.spendly.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** The heading of the generated API documentation. Each endpoint documents itself. */
@Configuration(proxyBeanMethods = false)
class ApiDocsConfig {

    @Bean
    OpenAPI spendlyApi() {
        return new OpenAPI().info(new Info()
                .title("Spendly API")
                .version("v1")
                .description("Amounts are text, such as \"250.00\". Errors use application/problem+json."));
    }
}
