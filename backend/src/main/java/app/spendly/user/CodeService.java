package app.spendly.user;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.util.HexFormat;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import app.spendly.common.ApiException;
import app.spendly.common.ApiProblem;

/** Creates, emails and checks 6-digit codes. */
@Service
class CodeService {

    static final Duration LIFETIME = Duration.ofMinutes(15);
    private static final Logger log = LoggerFactory.getLogger(CodeService.class);

    private final OneTimeCodeRepository codes;
    private final EmailSender emails;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    CodeService(OneTimeCodeRepository codes, EmailSender emails, Clock clock) {
        this.codes = codes;
        this.emails = emails;
        this.clock = clock;
    }

    /** Replaces any earlier code for the same purpose, then emails the new one once the transaction commits. */
    @Transactional(propagation = Propagation.MANDATORY)
    void issue(User user, OneTimeCode.Purpose purpose) {
        var now = clock.instant();
        var code = "%06d".formatted(random.nextInt(1_000_000));
        codes.deleteAllFor(user.getId(), purpose);
        codes.save(new OneTimeCode(user.getId(), purpose, hash(user, purpose, code), now.plus(LIFETIME), now));
        var to = user.getEmail();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                send(to, purpose, code);
            }
        });
    }

    /** Uses the code if it's right. Wrong tries count towards the limit even though this then fails. */
    @Transactional(propagation = Propagation.MANDATORY, noRollbackFor = ApiException.class)
    void use(User user, OneTimeCode.Purpose purpose, String code) {
        var now = clock.instant();
        var current = codes.findByUserIdAndPurposeAndUsedAtIsNullOrderByCreatedAtDesc(user.getId(), purpose).stream()
                .findFirst().filter(c -> c.isUsable(now))
                .orElseThrow(() -> new ApiException(ApiProblem.INVALID_CODE));
        var given = hash(user, purpose, code == null ? "" : code.trim()).getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(given, current.getCodeHash().getBytes(StandardCharsets.UTF_8))) {
            current.recordWrongAttempt();
            throw new ApiException(ApiProblem.INVALID_CODE);
        }
        current.markUsed(now);
    }

    private void send(String to, OneTimeCode.Purpose purpose, String code) {
        var subject = purpose == OneTimeCode.Purpose.verify_email ? "Confirm your email for Spendly"
                : "Reset your Spendly password";
        var task = purpose == OneTimeCode.Purpose.verify_email ? "confirm your email" : "choose a new password";
        var body = """
                Your Spendly code is %s

                Enter it in the app to %s. It works once and lasts 15 minutes.

                Spendly will never ask you for this code by phone, message or email. If you didn't ask for it, you can ignore this email.
                """.formatted(code, task);
        try {
            emails.send(to, subject, body);
        } catch (RuntimeException e) {
            // Never log the address or the code. The person can ask for a new code.
            log.warn("Couldn't send the {} email: {}", purpose, e.getClass().getSimpleName());
        }
    }

    /** The user ID and purpose are mixed in, so the same code means a different hash elsewhere. */
    private static String hash(User user, OneTimeCode.Purpose purpose, String code) {
        try {
            var digest = MessageDigest.getInstance("SHA-256")
                    .digest((user.getId() + ":" + purpose + ":" + code).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
