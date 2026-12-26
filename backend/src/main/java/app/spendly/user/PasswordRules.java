package app.spendly.user;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import app.spendly.common.FieldProblem;

/**
 * Length plus a check against very common passwords, following current NIST guidance:
 * no rules about symbols or capitals, which push people towards predictable patterns.
 */
@Component
class PasswordRules {

    static final int MIN = 8;
    static final int MAX = 128;

    private final Set<String> common;

    PasswordRules() {
        try (var reader = new BufferedReader(new InputStreamReader(
                new ClassPathResource("user/common-passwords.txt").getInputStream(), StandardCharsets.UTF_8))) {
            common = reader.lines().map(String::trim).filter(line -> !line.isEmpty() && !line.startsWith("#"))
                    .collect(Collectors.toUnmodifiableSet());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Length is checked by annotations on the request; this adds the common-password check. */
    void check(String field, String password) {
        if (common.contains(password.toLowerCase(Locale.ROOT))) {
            throw new FieldProblem(field, "This password is too common. Try a few unrelated words.");
        }
    }
}
