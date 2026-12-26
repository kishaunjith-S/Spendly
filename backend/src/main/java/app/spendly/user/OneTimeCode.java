package app.spendly.user;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "one_time_codes")
class OneTimeCode {

    enum Purpose { verify_email, reset_password }

    static final int MAX_ATTEMPTS = 5;

    @Id
    private UUID id;
    private UUID userId;
    @Enumerated(EnumType.STRING)
    private Purpose purpose;
    private String codeHash;
    private Instant expiresAt;
    private int attempts;
    private Instant usedAt;
    private Instant createdAt;

    protected OneTimeCode() {} // for JPA

    OneTimeCode(UUID userId, Purpose purpose, String codeHash, Instant expiresAt, Instant now) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.purpose = purpose;
        this.codeHash = codeHash;
        this.expiresAt = expiresAt;
        this.createdAt = now;
    }

    String getCodeHash() { return codeHash; }

    boolean isUsable(Instant now) {
        return usedAt == null && attempts < MAX_ATTEMPTS && expiresAt.isAfter(now);
    }

    void recordWrongAttempt() { attempts++; }

    void markUsed(Instant now) { usedAt = now; }
}
