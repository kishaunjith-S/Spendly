package app.spendly.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

import app.spendly.common.ApiProblem;
import app.spendly.common.Problems;
import tools.jackson.databind.json.JsonMapper;

/**
 * Everything is refused unless it's listed here. Phase 5 adds login; until then only the
 * health check is open.
 */
@Configuration(proxyBeanMethods = false)
class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http, JsonMapper json) throws Exception {
        return http
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.GET, "/api/v1/health").permitAll()
                        .anyRequest().authenticated())
                // No sessions or cookies yet, so there's nothing for CSRF protection to protect.
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, ex) ->
                                write(json, request, response, ApiProblem.UNAUTHENTICATED))
                        .accessDeniedHandler((request, response, ex) ->
                                write(json, request, response, ApiProblem.FORBIDDEN)))
                .build();
    }

    /** Security refuses requests before Spring MVC runs, so it writes the error itself. */
    private static void write(JsonMapper json, HttpServletRequest request, HttpServletResponse response,
            ApiProblem problem) throws java.io.IOException {
        response.setStatus(problem.status().value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        json.writeValue(response.getOutputStream(), Problems.of(problem, request));
    }
}
