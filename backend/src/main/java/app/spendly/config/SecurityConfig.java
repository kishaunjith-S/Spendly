package app.spendly.config;

import java.util.List;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import app.spendly.common.ApiProblem;
import app.spendly.common.Problems;
import app.spendly.common.RequestIds;
import tools.jackson.databind.json.JsonMapper;

/**
 * Everything is refused unless it's listed here. Open without a login: the health
 * check, the sign-in endpoints under /api/v1/auth, and the API documentation when it's switched on.
 */
@Configuration(proxyBeanMethods = false)
class SecurityConfig {

    private static final String[] API_DOCS = {"/api/docs", "/api/docs/**", "/api/swagger-ui/**"};

    @Bean
    SecurityFilterChain api(HttpSecurity http, JsonMapper json,
            @Value("${API_DOCS_ENABLED:false}") boolean apiDocsEnabled,
            @Value("${CORS_ALLOWED_ORIGINS:http://localhost:5173}") List<String> allowedOrigins) throws Exception {
        return http
                .authorizeHttpRequests(auth -> {
                    auth.requestMatchers(HttpMethod.GET, "/api/v1/health").permitAll();
                    // Registering, logging in and resetting a password happen before there's a login.
                    auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/**").permitAll();
                    if (apiDocsEnabled) auth.requestMatchers(HttpMethod.GET, API_DOCS).permitAll();
                    auth.anyRequest().authenticated();
                })
                .cors(cors -> cors.configurationSource(corsFor(allowedOrigins)))
                // "Authorization: Bearer <access token>" logs the request in. A bad or expired token gets 401.
                .oauth2ResourceServer(oauth -> oauth
                        .jwt(jwt -> {})
                        .authenticationEntryPoint((request, response, ex) ->
                                write(json, request, response, ApiProblem.UNAUTHENTICATED)))
                .headers(headers -> headers.referrerPolicy(policy -> policy.policy(ReferrerPolicy.NO_REFERRER)))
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

    /** Only the listed web addresses may call the API from a browser. */
    private static CorsConfigurationSource corsFor(List<String> allowedOrigins) {
        var cors = new CorsConfiguration();
        cors.setAllowedOrigins(allowedOrigins.stream().map(String::trim).filter(origin -> !origin.isEmpty()).toList());
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE"));
        cors.setAllowedHeaders(List.of("Authorization", "Content-Type", RequestIds.HEADER));
        cors.setExposedHeaders(List.of(RequestIds.HEADER));
        cors.setMaxAge(3600L);
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", cors);
        return source;
    }

    /** Security refuses requests before Spring MVC runs, so it writes the error itself. */
    private static void write(JsonMapper json, HttpServletRequest request, HttpServletResponse response,
            ApiProblem problem) throws java.io.IOException {
        response.setStatus(problem.status().value());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        json.writeValue(response.getOutputStream(), Problems.of(problem, request));
    }
}
