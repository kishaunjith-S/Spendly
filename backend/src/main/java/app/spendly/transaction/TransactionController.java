package app.spendly.transaction;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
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
import org.springframework.util.MultiValueMap;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import app.spendly.account.AccountService.Reopened;
import app.spendly.common.ApiException;
import app.spendly.common.ApiProblem;
import app.spendly.common.FieldProblem;
import app.spendly.user.UserService;

@RestController
@RequestMapping("/api/v1/transactions")
class TransactionController {

    static final String PAYMENT_METHODS = "upi|cash|debit_card|credit_card|neft|imps|rtgs|other";

    /** The body of a create (needs id) and of an edit (needs version). */
    record TransactionRequest(
            UUID id,
            @NotNull @Pattern(regexp = "expense|income|transfer", message = "Choose expense, income or transfer.")
            String type,
            @NotNull @DecimalMin(value = "0.01", message = "Enter an amount above zero.")
            @Digits(integer = 9, fraction = 2, message = "Use an amount such as 1250.50.") BigDecimal amount,
            UUID categoryId,
            UUID accountId,
            UUID fromAccountId,
            UUID toAccountId,
            @NotNull Instant occurredAt,
            @NotNull LocalDate localDate,
            @NotBlank @Size(max = 64) String timeZone,
            @Size(max = 60) String merchant,
            @Size(max = 100) String description,
            @Pattern(regexp = PAYMENT_METHODS, message = "Choose one of the payment methods.") String paymentMethod,
            @Size(max = 500) String notes,
            Long version) {

        TransactionService.Details details() {
            return new TransactionService.Details(type, amount, categoryId, accountId, fromAccountId, toAccountId,
                    occurredAt, localDate, timeZone, merchant, description, paymentMethod, notes);
        }
    }

    record TransactionView(String id, String type, BigDecimal amount, String categoryId, String accountId,
            String fromAccountId, String toAccountId, Instant occurredAt, LocalDate localDate, String timeZone, String merchant, String description,
            String paymentMethod, String notes, long version, List<Reopened> reopenedAccounts) {}

    record Deleted(List<Reopened> reopenedAccounts) {}

    record PageView(List<TransactionView> items, int page, int size, boolean hasMore,
            List<TransactionService.DayTotal> dayTotals) {}

    static final int MAX_PAGE_SIZE = 100;

    private final TransactionService transactions;
    private final TransactionSearch search;
    private final UserService users;

    TransactionController(TransactionService transactions, TransactionSearch search, UserService users) {
        this.transactions = transactions;
        this.search = search;
        this.users = users;
    }

    static TransactionView view(TransactionService.Saved saved) {
        var t = saved.transaction();
        return new TransactionView(t.getId().toString(), t.getType(), t.getAmount(),
                t.getCategoryId() == null ? null : t.getCategoryId().toString(),
                text(saved.accountId()), text(saved.fromAccountId()), text(saved.toAccountId()), t.getOccurredAt(),
                t.getLocalDate(),
                t.getTimeZone(), t.getMerchant(), t.getDescription(), t.getPaymentMethod(), t.getNotes(),
                t.getVersion(), saved.reopened());
    }

    private static String text(UUID id) {
        return id == null ? null : id.toString();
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
    ResponseEntity<TransactionView> create(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody TransactionRequest request) {
        if (request.id() == null) throw new FieldProblem("id", "Send the ID the phone created.");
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

    record Count(long count) {}

    /** History: search, filters and sort come as query parameters (see TransactionQuery). */
    @GetMapping
    PageView page(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size, @RequestParam MultiValueMap<String, String> params) {
        var query = TransactionQuery.of(params);
        var safePage = Math.max(page, 0);
        var safeSize = Math.clamp(size, 1, MAX_PAGE_SIZE);
        var result = transactions.page(users.current(jwt).getId(), query, safePage, safeSize);
        return new PageView(result.items().stream().map(TransactionController::view).toList(), safePage, safeSize,
                result.hasMore(), result.dayTotals());
    }

    @GetMapping("/count")
    Count count(@AuthenticationPrincipal Jwt jwt, @RequestParam MultiValueMap<String, String> params) {
        return new Count(transactions.count(users.current(jwt).getId(), TransactionQuery.of(params)));
    }

    /** Home: one month's spending, income and spending per category. month is such as 2026-12. */
    @GetMapping("/summary")
    TransactionSearch.Summary summary(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) String month) {
        return search.summary(users.current(jwt).getId(), month(month));
    }

    private static YearMonth month(String raw) {
        if (raw != null && raw.matches("\\d{4}-\\d{2}")) {
            try {
                return YearMonth.parse(raw);
            } catch (DateTimeParseException e) {
                // a month such as 2026-13: refused below
            }
        }
        throw new FieldProblem("month", "Use a month such as 2026-12.");
    }

    @PutMapping("/{id}")
    TransactionView update(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
            @Valid @RequestBody TransactionRequest request) {
        if (request.version() == null) throw new FieldProblem("version", "Send the version you edited.");
        return view(transactions.update(users.current(jwt).getId(), id(id), request.version(), request.details()));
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
