package app.spendly.transaction;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

/** Income, an expense or a transfer. The amount is always positive; entries carry the sign. */
@Entity
@Table(name = "transactions")
class Transaction {

    @Id
    private UUID id;
    private UUID userId;
    private String type;
    private BigDecimal amount;
    private UUID categoryId;
    private Instant occurredAt;
    private LocalDate localDate;
    private String timeZone;
    private String merchant;
    private String description;
    private String paymentMethod;
    private String notes;
    @Version
    private long version;
    private Instant deletedAt;
    private Instant createdAt;
    private Instant updatedAt;

    protected Transaction() {} // for JPA

    /** The ID comes from the phone, so a retried upload finds the copy it already made. */
    Transaction(UUID id, UUID userId, TransactionService.Details details, Instant now) {
        this.id = id;
        this.userId = userId;
        this.createdAt = now;
        apply(details, now);
    }

    void apply(TransactionService.Details d, Instant now) {
        this.type = d.type();
        this.amount = d.amount();
        this.categoryId = d.categoryId();
        this.occurredAt = d.occurredAt();
        this.localDate = d.localDate();
        this.timeZone = d.timeZone();
        this.merchant = d.merchant();
        this.description = d.description();
        this.paymentMethod = d.paymentMethod();
        this.notes = d.notes();
        this.updatedAt = now;
    }

    void delete(Instant now) {
        this.deletedAt = now;
        this.updatedAt = now;
    }

    UUID getId() { return id; }
    UUID getUserId() { return userId; }
    String getType() { return type; }
    BigDecimal getAmount() { return amount; }
    UUID getCategoryId() { return categoryId; }
    Instant getOccurredAt() { return occurredAt; }
    LocalDate getLocalDate() { return localDate; }
    String getTimeZone() { return timeZone; }
    String getMerchant() { return merchant; }
    String getDescription() { return description; }
    String getPaymentMethod() { return paymentMethod; }
    String getNotes() { return notes; }
    long getVersion() { return version; }
    boolean isDeleted() { return deletedAt != null; }
}
