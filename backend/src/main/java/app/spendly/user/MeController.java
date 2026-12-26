package app.spendly.user;

import java.util.UUID;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The logged-in person's own profile. "Me" always means the owner of the access token. */
@RestController
@RequestMapping("/api/v1/me")
class MeController {

    record Profile(String id, String name, String email, String timeZone, boolean emailVerified) {
        static Profile of(User user) {
            return new Profile(user.getId().toString(), user.getName(), user.getEmail(), user.getTimeZone(),
                    user.isEmailVerified());
        }
    }

    record ProfileChange(@Size(min = 1, max = 60) String name, @Size(max = 64) String timeZone) {}

    record CodeRequest(@NotBlank @Size(max = 12) String code) {}

    record PasswordChange(
            @NotBlank @Size(max = PasswordRules.MAX) String currentPassword,
            @NotBlank @Size(min = PasswordRules.MIN, max = PasswordRules.MAX) String newPassword) {}

    record DeleteRequest(@NotBlank @Size(max = PasswordRules.MAX) String password) {}

    private final UserService users;
    private final Limits limits;

    MeController(UserService users, Limits limits) {
        this.users = users;
        this.limits = limits;
    }

    private UUID id(Jwt jwt) {
        return users.current(jwt).getId();
    }

    @GetMapping
    Profile me(@AuthenticationPrincipal Jwt jwt) {
        return Profile.of(users.current(jwt));
    }

    @PatchMapping
    Profile update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ProfileChange change) {
        return Profile.of(users.updateProfile(id(jwt), change.name(), change.timeZone()));
    }

    @PostMapping("/email-verification/request")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void requestCode(@AuthenticationPrincipal Jwt jwt, HttpServletRequest http) {
        var userId = id(jwt);
        limits.code(http, userId.toString());
        users.requestEmailVerification(userId);
    }

    @PostMapping("/email-verification/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void confirm(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CodeRequest request) {
        users.confirmEmail(id(jwt), request.code());
    }

    @PostMapping("/password")
    TokenService.Tokens changePassword(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PasswordChange change) {
        return users.changePassword(id(jwt), change.currentPassword(), change.newPassword());
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DeleteRequest request) {
        users.delete(id(jwt), request.password());
    }
}
