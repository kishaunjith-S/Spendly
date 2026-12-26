package app.spendly;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;

// Without this, Spring Boot creates a default user and prints its password in the log.
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class SpendlyApplication {

    public static void main(String[] args) {
        SpringApplication.run(SpendlyApplication.class, args);
    }
}
