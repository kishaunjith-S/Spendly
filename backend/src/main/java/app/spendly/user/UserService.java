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
    private final CodeService codes;
    private final app.spendly.account.AccountService accounts;
    private final app.spendly.category.CategoryService categories;
    private final Clock clock;
    // Checked when the email is unknown, so a wrong email takes as long as a wrong password.
    private final String dummyHash;

    UserService(UserRepository users, PasswordEncoder passwords, PasswordRules passwordRules, TokenService tokens,
            CodeService codes, app.spendly.account.AccountService accounts,
            app.spendly.category.CategoryService categories, Clock clock) {
        this.users = users;
        this.passwords = passwords;
        this.passwordRules = passwordRules;
        this.tokens = tokens;
        this.codes = codes;
        this.accounts = accounts;
        this.categories = categories;
        this.clock = clock;
        this.dummyHash = passwords.encode(UUID.randomUUID().toString());
    }

    record Login(User user, TokenService.Tokens tokens) {}

    @Transactional
    Login register(String name, String email, String password) {
        var normalized = normalize(email);
        passwordRules.check("password", password);
        if (users.existsByEmail(normalized)) throw new ApiException(ApiProblem.EMAIL_TAKEN);
        var user = users.saveAndFlush(new User(normalized, passwords.encode(password), name.trim(), clock.instant()));
        accounts.createDefaultCash(user.getId(), java.time.ZoneId.of(user.getTimeZone()));
        categories.createDefaults(user.getId());
        codes.issue(user, OneTimeCode.Purpose.verify_email);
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

    /** Emails a reset code if the account exists. The caller always answers the same way. */
    @Transactional
    void requestPasswordReset(String email) {
        users.findByEmail(normalize(email)).ifPresent(user -> codes.issue(user, OneTimeCode.Purpose.reset_password));
    }

    @Transactional(noRollbackFor = ApiException.class)
    void resetPassword(String email, String code, String newPassword) {
        passwordRules.check("newPassword", newPassword);
        var user = users.findByEmail(normalize(email)).orElseThrow(() -> new ApiException(ApiProblem.INVALID_CODE));
        codes.use(user, OneTimeCode.Purpose.reset_password, code);
        user.changePassword(passwords.encode(newPassword), clock.instant());
        tokens.revokeAll(user.getId());
    }

    @Transactional
    void requestEmailVerification(UUID userId) {
        codes.issue(load(userId), OneTimeCode.Purpose.verify_email);
    }

    @Transactional(noRollbackFor = ApiException.class)
    void confirmEmail(UUID userId, String code) {
        var user = load(userId);
        codes.use(user, OneTimeCode.Purpose.verify_email, code);
        user.markEmailVerified(clock.instant());
    }

    @Transactional
    User updateProfile(UUID userId, String name, String timeZone) {
        var user = load(userId);
        var now = clock.instant();
        if (name != null) user.rename(name.trim(), now);
        if (timeZone != null) {
            try {
                user.moveTo(java.time.ZoneId.of(timeZone).getId(), now);
            } catch (java.time.DateTimeException e) {
                throw new app.spendly.common.FieldProblem("timeZone", "Choose a time zone from the list.");
            }
        }
        return user;
    }

    /** Ends every login, including this one, and returns fresh tokens so this device stays logged in. */
    @Transactional
    TokenService.Tokens changePassword(UUID userId, String currentPassword, String newPassword) {
        var user = load(userId);
        if (!passwords.matches(currentPassword, user.getPasswordHash())) {
            throw new app.spendly.common.FieldProblem("currentPassword", "That isn't your current password.");
        }
        passwordRules.check("newPassword", newPassword);
        user.changePassword(passwords.encode(newPassword), clock.instant());
        tokens.revokeAll(userId);
        return tokens.issue(userId);
    }

    /** Deletes the person and, through the database's cascades, everything they own. */
    @Transactional
    void delete(UUID userId, String password) {
        var user = load(userId);
        if (!passwords.matches(password, user.getPasswordHash())) {
            throw new app.spendly.common.FieldProblem("password", "That isn't your password.");
        }
        users.delete(user);
    }

    private User load(UUID userId) {
        return users.findById(userId).orElseThrow(() -> new ApiException(ApiProblem.UNAUTHENTICATED));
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
