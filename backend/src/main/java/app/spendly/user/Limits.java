package app.spendly.user;

import java.time.Duration;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import app.spendly.common.RateLimiter;

/** The sign-in rate limits from the Phase 5 design, per network address and per email. */
@Component
class Limits {

    private final RateLimiter limiter;
    private final int loginPerMinute;
    private final int registrationsPerHour;
    private final int codesPer15Minutes;

    Limits(RateLimiter limiter,
            @Value("${spendly.limits.login-per-minute}") int loginPerMinute,
            @Value("${spendly.limits.registrations-per-hour}") int registrationsPerHour,
            @Value("${spendly.limits.codes-per-15-minutes}") int codesPer15Minutes) {
        this.limiter = limiter;
        this.loginPerMinute = loginPerMinute;
        this.registrationsPerHour = registrationsPerHour;
        this.codesPer15Minutes = codesPer15Minutes;
    }

    void login(HttpServletRequest request, String email) {
        limiter.check("login:addr:" + request.getRemoteAddr(), loginPerMinute, Duration.ofMinutes(1));
        limiter.check("login:email:" + UserService.normalize(email), loginPerMinute, Duration.ofMinutes(1));
    }

    void registration(HttpServletRequest request) {
        limiter.check("register:addr:" + request.getRemoteAddr(), registrationsPerHour, Duration.ofHours(1));
    }

    void code(HttpServletRequest request, String emailOrUserId) {
        limiter.check("code:addr:" + request.getRemoteAddr(), codesPer15Minutes * 3, Duration.ofMinutes(15));
        limiter.check("code:who:" + emailOrUserId.trim().toLowerCase(java.util.Locale.ROOT), codesPer15Minutes,
                Duration.ofMinutes(15));
    }
}
