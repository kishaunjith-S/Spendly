package app.spendly.config;

import java.util.List;

import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.beans.factory.config.ConfigurableListableBeanFactory;
import org.springframework.context.EnvironmentAware;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * Stops startup early when a required setting is missing.
 *
 * Spring would otherwise keep going with the literal text "${DATABASE_PASSWORD}" and fail
 * later with a confusing connection error. This runs before any bean is created, once every
 * setting (including test settings) has been loaded.
 */
@Component
class RequiredSettings implements BeanFactoryPostProcessor, EnvironmentAware {

    static final List<String> REQUIRED = List.of("DATABASE_USER", "DATABASE_PASSWORD", "JWT_SECRET");

    private Environment environment;

    @Override
    public void setEnvironment(Environment environment) {
        this.environment = environment;
    }

    @Override
    public void postProcessBeanFactory(ConfigurableListableBeanFactory beanFactory) {
        var missing = REQUIRED.stream().filter(name -> isBlank(environment.getProperty(name))).toList();
        if (!missing.isEmpty()) {
            // Names only: a value must never appear in a message or log.
            throw new IllegalStateException("Missing required setting(s): " + String.join(", ", missing)
                    + ". Copy .env.example to .env and fill them in, or set them as environment variables.");
        }
        // HS256 needs a key of at least 256 bits; a shorter one is easy to guess.
        if (environment.getProperty("JWT_SECRET").getBytes(java.nio.charset.StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("JWT_SECRET must be at least 32 bytes. See .env.example for how to make one.");
        }
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
