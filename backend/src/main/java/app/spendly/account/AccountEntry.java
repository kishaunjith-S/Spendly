package app.spendly.account;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** What one transaction does to one account: a signed amount on a date. */
@Entity
@Table(name = "account_entries")
class AccountEntry {

    @Id
    private UUID id;
    private UUID userId;
    private UUID transactionId;
    private UUID accountId;
    private BigDecimal amount;
    private LocalDate localDate;

    protected AccountEntry() {} // for JPA

    AccountEntry(UUID userId, UUID transactionId, UUID accountId, BigDecimal amount, LocalDate localDate) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.transactionId = transactionId;
        this.accountId = accountId;
        this.amount = amount;
        this.localDate = localDate;
    }

    UUID getAccountId() { return accountId; }
    UUID getTransactionId() { return transactionId; }
    BigDecimal getAmount() { return amount; }
}
