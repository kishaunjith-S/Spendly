package app.spendly.user;

import java.time.Clock;
import java.util.Locale;
import java.util.UUID;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import app.spendly.common.ApiException;
import app.spendly.common.ApiProblem;

@Service
public class UserService {

    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final PasswordRules passwordRules;
    private final TokenService tokens;
    private final Clock clock;
    // Checked when the email is unknown, so a wrong email takes as long as a wrong password.
    private final String dummyHash;

    UserService(UserRepository users, PasswordEncoder passwords, PasswordRules passwordRules, TokenService tokens,
            Clock clock) {
        this.users = users;
        this.passwords = passwords;
        this.passwordRules = passwordRules;
        this.tokens = tokens;
        this.clock = clock;
        this.dummyHash = passwords.encode(UUID.randomUUID().toString());
    }

    record Login(User user, TokenService.Tokens tokens) {}

    @Transactional
    Login register(String name, String email, String password) {
        var normalized = normalize(email);
        passwordRules.check("password", password);
        if (users.existsByEmail(normalized)) throw new ApiException(ApiProblem.EMAIL_TAKEN);
        var user = users.save(new User(normalized, passwords.encode(password), name.trim(), clock.instant()));
        return new Login(user, tokens.issue(user.getId()));
    }

    @Transactional
    Login login(String email, String password) {
        var user = users.findByEmail(normalize(email));
        var hash = user.map(User::getPasswordHash).orElse(dummyHash);
        // Same error, and about the same time, whether the email or the password was wrong.
        if (!passwords.matches(password, hash) || user.isEmpty()) throw new ApiException(ApiProblem.INVALID_LOGIN);
        return new Login(user.get(), tokens.issue(user.get().getId()));
    }

    /**
     * The person a request's access token belongs to. A token for a user who no longer exists
     * is treated as no login at all. The user ID never comes from the request body.
     */
    @Transactional(readOnly = true)
    public User current(Jwt jwt) {
        try {
            return users.findById(UUID.fromString(jwt.getSubject()))
                    .orElseThrow(() -> new ApiException(ApiProblem.UNAUTHENTICATED));
        } catch (IllegalArgumentException e) {
            throw new ApiException(ApiProblem.UNAUTHENTICATED);
        }
    }

    static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
