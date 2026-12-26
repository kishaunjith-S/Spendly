package app.spendly.user;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import app.spendly.common.ApiException;
import app.spendly.common.ApiProblem;

/** Issues access tokens (JWTs, 15 minutes) and rotating refresh tokens (random, 30 days). */
@Service
class TokenService {

    static final Duration ACCESS_LIFETIME = Duration.ofMinutes(15);
    static final Duration REFRESH_LIFETIME = Duration.ofDays(30);

    record Tokens(String accessToken, String refreshToken, long expiresIn) {}

    private final JwtEncoder jwtEncoder;
    private final RefreshTokenRepository refreshTokens;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    TokenService(JwtEncoder jwtEncoder, RefreshTokenRepository refreshTokens, Clock clock) {
        this.jwtEncoder = jwtEncoder;
        this.refreshTokens = refreshTokens;
        this.clock = clock;
    }

    /** A new login: a new family of refresh tokens. */
    @Transactional
    Tokens issue(UUID userId) {
        return issue(userId, UUID.randomUUID());
    }

    /**
     * Swaps a refresh token for new tokens. A token that was already used means someone copied it,
     * so the whole family is revoked and both the thief and the owner must log in again.
     */
    @Transactional(noRollbackFor = ApiException.class)
    Tokens refresh(String rawToken) {
        var now = clock.instant();
        var token = refreshTokens.findByTokenHash(hash(rawToken))
                .orElseThrow(() -> new ApiException(ApiProblem.UNAUTHENTICATED));
        if (token.wasAlreadyUsed()) refreshTokens.revokeFamily(token.getFamilyId(), now);
        if (!token.isUsable(now)) throw new ApiException(ApiProblem.UNAUTHENTICATED);
        token.markUsed(now);
        return issue(token.getUserId(), token.getFamilyId());
    }

    /** Ends one login. Unknown tokens are ignored, so logout always succeeds. */
    @Transactional
    void revoke(String rawToken) {
        refreshTokens.findByTokenHash(hash(rawToken))
                .ifPresent(token -> refreshTokens.revokeFamily(token.getFamilyId(), clock.instant()));
    }

    /** Ends every login, such as after a password change. */
    @Transactional
    void revokeAll(UUID userId) {
        refreshTokens.revokeAllFor(userId, clock.instant());
    }

    private Tokens issue(UUID userId, UUID familyId) {
        var now = clock.instant();
        var claims = JwtClaimsSet.builder().subject(userId.toString()).issuedAt(now)
                .expiresAt(now.plus(ACCESS_LIFETIME)).build();
        var access = jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();

        var bytes = new byte[32];
        random.nextBytes(bytes);
        var refresh = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        refreshTokens.save(new RefreshToken(userId, familyId, hash(refresh), now.plus(REFRESH_LIFETIME), now));
        return new Tokens(access, refresh, ACCESS_LIFETIME.toSeconds());
    }

    /** SHA-256 is enough here: the token is 256 random bits, so it can't be guessed from its hash. */
    static String hash(String raw) {
        try {
            var digest = MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
