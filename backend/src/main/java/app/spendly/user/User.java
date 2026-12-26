package app.spendly.user;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A person with a Spendly login. The password is only ever held as a BCrypt hash. */
@Entity
@Table(name = "users")
public class User {

    @Id
    private UUID id;

    @Column(columnDefinition = "citext")
    private String email;

    private String passwordHash;
    private String name;
    private String timeZone;
    private Instant emailVerifiedAt;
    private Instant createdAt;
    private Instant updatedAt;

    protected User() {} // for JPA

    User(String email, String passwordHash, String name, Instant now) {
        this.id = UUID.randomUUID();
        this.email = email;
        this.passwordHash = passwordHash;
        this.name = name;
        this.timeZone = "Asia/Kolkata";
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getId() { return id; }
    public String getEmail() { return email; }
    String getPasswordHash() { return passwordHash; }
    public String getName() { return name; }
    public String getTimeZone() { return timeZone; }
    public boolean isEmailVerified() { return emailVerifiedAt != null; }

    void rename(String name, Instant now) { this.name = name; this.updatedAt = now; }
    void moveTo(String timeZone, Instant now) { this.timeZone = timeZone; this.updatedAt = now; }
    void changePassword(String passwordHash, Instant now) { this.passwordHash = passwordHash; this.updatedAt = now; }
    void markEmailVerified(Instant now) { this.emailVerifiedAt = now; this.updatedAt = now; }
}
