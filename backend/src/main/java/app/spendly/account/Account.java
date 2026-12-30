package app.spendly.account;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "accounts")
class Account {

    @Id
    private UUID id;
    private UUID userId;
    private String name;
    private String type;
    private String currency;
    private BigDecimal openingBalance;
    private LocalDate openingDate;
    private boolean defaultCash;
    private Instant archivedAt;
    @Version
    private long version;
    private Instant createdAt;
    private Instant updatedAt;

    protected Account() {} // for JPA

    Account(UUID userId, String name, String type, BigDecimal openingBalance, LocalDate openingDate,
            boolean defaultCash, Instant now) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.name = name;
        this.type = type;
        this.currency = "INR";
        this.openingBalance = openingBalance;
        this.openingDate = openingDate;
        this.defaultCash = defaultCash;
        this.createdAt = now;
        this.updatedAt = now;
    }

    UUID getId() { return id; }
    UUID getUserId() { return userId; }
    String getName() { return name; }
    String getType() { return type; }
    String getCurrency() { return currency; }
    BigDecimal getOpeningBalance() { return openingBalance; }
    LocalDate getOpeningDate() { return openingDate; }
    boolean isDefaultCash() { return defaultCash; }
    boolean isArchived() { return archivedAt != null; }
    long getVersion() { return version; }

    void change(String name, String type, BigDecimal openingBalance, LocalDate openingDate, Instant now) {
        this.name = name;
        this.type = type;
        this.openingBalance = openingBalance;
        this.openingDate = openingDate;
        this.updatedAt = now;
    }

    void archive(Instant now) {
        this.archivedAt = now;
        this.updatedAt = now;
    }

    /** Reopened by a new entry while another open account has taken its name. */
    void restoreAs(String name, Instant now) {
        this.name = name;
        restore(now);
    }

    void restore(Instant now) {
        this.archivedAt = null;
        this.updatedAt = now;
    }
}
