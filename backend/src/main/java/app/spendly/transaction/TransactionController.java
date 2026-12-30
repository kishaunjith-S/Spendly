package app.spendly.transaction;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import app.spendly.account.AccountService.Reopened;
import app.spendly.common.ApiException;
import app.spendly.common.ApiProblem;
import app.spendly.user.UserService;

@RestController
@RequestMapping("/api/v1/transactions")
class TransactionController {

    static final String PAYMENT_METHODS = "upi|cash|debit_card|credit_card|neft|imps|rtgs|other";

    record CreateRequest(
            @NotNull UUID id,
            @NotNull @Pattern(regexp = "expense|income", message = "Choose expense or income.") String type,
            @NotNull @DecimalMin(value = "0.01", message = "Enter an amount above zero.")
            @Digits(integer = 9, fraction = 2, message = "Use an amount such as 1250.50.") BigDecimal amount,
            @NotNull UUID categoryId,
            @NotNull UUID accountId,
            @NotNull Instant occurredAt,
            @NotNull LocalDate localDate,
            @NotBlank @Size(max = 64) String timeZone,
            @Size(max = 60) String merchant,
            @Size(max = 100) String description,
            @Pattern(regexp = PAYMENT_METHODS, message = "Choose one of the payment methods.") String paymentMethod,
            @Size(max = 500) String notes) {

        TransactionService.Details details() {
            return new TransactionService.Details(type, amount, categoryId, accountId, occurredAt, localDate, timeZone,
                    merchant, description, paymentMethod, notes);
        }
    }

    record TransactionView(String id, String type, BigDecimal amount, String categoryId, String accountId,
            Instant occurredAt, LocalDate localDate, String timeZone, String merchant, String description,
            String paymentMethod, String notes, long version, List<Reopened> reopenedAccounts) {}

    record Deleted(List<Reopened> reopenedAccounts) {}

    private final TransactionService transactions;
    private final UserService users;

    TransactionController(TransactionService transactions, UserService users) {
        this.transactions = transactions;
        this.users = users;
    }

    static TransactionView view(TransactionService.Saved saved) {
        var t = saved.transaction();
        return new TransactionView(t.getId().toString(), t.getType(), t.getAmount(),
                t.getCategoryId() == null ? null : t.getCategoryId().toString(),
                saved.accountId() == null ? null : saved.accountId().toString(), t.getOccurredAt(), t.getLocalDate(),
                t.getTimeZone(), t.getMerchant(), t.getDescription(), t.getPaymentMethod(), t.getNotes(),
                t.getVersion(), saved.reopened());
    }

    /** A malformed ID is just another transaction that doesn't exist. */
    static UUID id(String raw) {
        try {
            return UUID.fromString(raw);
        } catch (IllegalArgumentException e) {
            throw new ApiException(ApiProblem.NOT_FOUND);
        }
    }

    @PostMapping
    ResponseEntity<TransactionView> create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateRequest request) {
        var userId = users.current(jwt).getId();
        TransactionService.Saved saved;
        try {
            saved = transactions.create(userId, request.id(), request.details());
        } catch (DataIntegrityViolationException e) {
            // The same ID arrived twice at once and the other request saved it first.
            saved = transactions.existing(userId, request.id());
            if (saved == null) throw e;
        }
        return ResponseEntity.status(saved.created() ? HttpStatus.CREATED : HttpStatus.OK).body(view(saved));
    }

    @GetMapping("/{id}")
    TransactionView get(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return view(transactions.get(users.current(jwt).getId(), id(id)));
    }

    @DeleteMapping("/{id}")
    Deleted delete(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return new Deleted(transactions.delete(users.current(jwt).getId(), id(id)));
    }
}
