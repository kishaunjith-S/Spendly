package app.spendly.user;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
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

    private final UserService users;

    MeController(UserService users) {
        this.users = users;
    }

    @GetMapping
    Profile me(@AuthenticationPrincipal Jwt jwt) {
        return Profile.of(users.current(jwt));
    }
}
