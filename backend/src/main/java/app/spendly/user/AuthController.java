package app.spendly.user;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Registering, logging in, refreshing and logging out. Open without a login (see SecurityConfig). */
@RestController
@RequestMapping("/api/v1/auth")
class AuthController {

    record RegisterRequest(
            @NotBlank @Size(max = 60) String name,
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(min = PasswordRules.MIN, max = PasswordRules.MAX) String password) {
        RegisterRequest {
            email = email == null ? null : email.trim(); // apps may send spaces from autocomplete
        }
    }

    record LoginRequest(@NotBlank String email, @NotBlank @Size(max = PasswordRules.MAX) String password) {
        LoginRequest {
            email = email == null ? null : email.trim();
        }
    }

    record RefreshRequest(@NotBlank @Size(max = 200) String refreshToken) {}

    record ResetRequest(@NotBlank @Size(max = 254) String email) {}

    record ResetConfirm(
            @NotBlank @Size(max = 254) String email,
            @NotBlank @Size(max = 12) String code,
            @NotBlank @Size(min = PasswordRules.MIN, max = PasswordRules.MAX) String newPassword) {}

    record TokensResponse(String accessToken, String refreshToken, long expiresIn, MeController.Profile user) {
        static TokensResponse of(UserService.Login login) {
            var t = login.tokens();
            return new TokensResponse(t.accessToken(), t.refreshToken(), t.expiresIn(),
                    MeController.Profile.of(login.user()));
        }
    }

    private final UserService users;
    private final TokenService tokens;
    private final Limits limits;

    AuthController(UserService users, TokenService tokens, Limits limits) {
        this.users = users;
        this.tokens = tokens;
        this.limits = limits;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    TokensResponse register(@Valid @RequestBody RegisterRequest request, HttpServletRequest http) {
        limits.registration(http);
        return TokensResponse.of(users.register(request.name(), request.email(), request.password()));
    }

    @PostMapping("/login")
    TokensResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        limits.login(http, request.email());
        return TokensResponse.of(users.login(request.email(), request.password()));
    }

    /** Only the new tokens: the app already has the profile. */
    @PostMapping("/refresh")
    TokenService.Tokens refresh(@Valid @RequestBody RefreshRequest request) {
        return tokens.refresh(request.refreshToken());
    }

    /** Always the same answer, so nobody can use this to find out who has an account. */
    @PostMapping("/password-reset/request")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void requestReset(@Valid @RequestBody ResetRequest request, HttpServletRequest http) {
        limits.code(http, request.email());
        users.requestPasswordReset(request.email());
    }

    @PostMapping("/password-reset/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void confirmReset(@Valid @RequestBody ResetConfirm request) {
        users.resetPassword(request.email(), request.code(), request.newPassword());
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(@Valid @RequestBody RefreshRequest request) {
        tokens.revoke(request.refreshToken());
    }
}
