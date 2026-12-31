package app.spendly.transaction;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import app.spendly.account.AccountService;
import app.spendly.account.AccountService.EntryLine;
import app.spendly.account.AccountService.Reopened;
import app.spendly.category.CategoryService;
import app.spendly.common.ApiException;
import app.spendly.common.ApiProblem;
import app.spendly.common.FieldProblem;

/**
 * Records income and expenses with their account entries (Phase 1 money rules). Every method
 * takes the owner; another person's transaction is simply not found.
 */
@Service
public class TransactionService {

    /** The furthest time zone ahead: no real date anywhere is later than today there. */
    private static final ZoneOffset FURTHEST_AHEAD = ZoneOffset.ofHours(14);

    private final TransactionRepository transactions;
    private final AccountService accounts;
    private final CategoryService categories;
    private final TransactionSearch search;
    private final Clock clock;

    TransactionService(TransactionRepository transactions, AccountService accounts, CategoryService categories,
            TransactionSearch search, Clock clock) {
        this.transactions = transactions;
        this.search = search;
        this.accounts = accounts;
        this.categories = categories;
        this.clock = clock;
    }

    /** For income and expenses, categoryId and accountId; for a transfer, fromAccountId and toAccountId. */
    record Details(String type, BigDecimal amount, UUID categoryId, UUID accountId, UUID fromAccountId,
            UUID toAccountId, Instant occurredAt, LocalDate localDate, String timeZone, String merchant,
            String description, String paymentMethod, String notes) {}

    /** A transaction with its entries: one line for income or an expense, two for a transfer. */
    record Saved(Transaction transaction, List<EntryLine> lines, List<Reopened> reopened, boolean created) {

        /** The account of income or an expense. */
        UUID accountId() {
            return transaction.getType().equals("transfer") || lines.isEmpty() ? null : lines.getFirst().accountId();
        }

        /** A transfer's From: the account the money left. */
        UUID fromAccountId() {
            return side(-1);
        }

        UUID toAccountId() {
            return side(1);
        }

        private UUID side(int sign) {
            if (!transaction.getType().equals("transfer")) return null;
            return lines.stream().filter(l -> l.amount().signum() == sign).map(EntryLine::accountId).findFirst()
                    .orElse(null);
        }
    }

    /**
     * Saves a new transaction, or answers with the one already saved under this ID, so an upload
     * that is retried after a lost reply never makes a second copy.
     */
    @Transactional
    Saved create(UUID userId, UUID id, Details details) {
        var existing = existing(userId, id);
        if (existing != null) return existing;
        var clean = check(userId, details);
        var transaction = transactions.saveAndFlush(new Transaction(id, userId, clean, clock.instant()));
        var lines = lines(clean);
        var reopened = accounts.replaceEntries(userId, id, clean.localDate(), lines);
        return new Saved(transaction, lines, reopened, true);
    }

    /** The saved copy of this ID, 410 if it was deleted, 409 if it is someone else's, or null. */
    @Transactional(readOnly = true)
    Saved existing(UUID userId, UUID id) {
        var found = transactions.findById(id);
        if (found.isEmpty()) return null;
        var transaction = found.get();
        if (!transaction.getUserId().equals(userId)) throw new ApiException(ApiProblem.CONFLICT);
        if (transaction.isDeleted()) throw new ApiException(ApiProblem.TRANSACTION_DELETED);
        return withEntries(transaction);
    }

    @Transactional(readOnly = true)
    Saved get(UUID userId, UUID id) {
        return withEntries(load(userId, id));
    }

    /** Changes everything but the ID and kind of record; a stale version means someone else changed it first. */
    @Transactional
    Saved update(UUID userId, UUID id, long version, Details details) {
        var transaction = load(userId, id);
        if (transaction.getVersion() != version) throw new ApiException(ApiProblem.CONFLICT);
        if (transaction.getType().equals("transfer") != details.type().equals("transfer")) {
            throw new FieldProblem("type", "A transfer stays a transfer. Delete it and record it again instead.");
        }
        var clean = check(userId, details);
        transaction.apply(clean, clock.instant());
        transactions.saveAndFlush(transaction);
        var lines = lines(clean);
        var reopened = accounts.replaceEntries(userId, id, clean.localDate(), lines);
        return new Saved(transaction, lines, reopened, false);
    }

    record DayTotal(LocalDate date, BigDecimal spending, BigDecimal income) {}

    record Page(List<Saved> items, boolean hasMore, List<DayTotal> dayTotals) {}

    /**
     * One page of History for this query. Each date on the page gets its totals over every
     * matching transaction that day, so a day that runs onto the next page still shows the right
     * figure. Sorted by amount there are no day headers, so no totals either.
     */
    @Transactional(readOnly = true)
    Page page(UUID userId, TransactionQuery query, int page, int size) {
        var ids = search.ids(userId, query, page, size);
        var hasMore = ids.size() > size;
        var wanted = hasMore ? ids.subList(0, size) : ids;
        var byId = new java.util.HashMap<UUID, Transaction>();
        transactions.findAllById(wanted).forEach(t -> byId.put(t.getId(), t));
        var rows = wanted.stream().map(byId::get).filter(java.util.Objects::nonNull).toList();
        var linesOf = accounts.entriesOf(wanted);
        var items = rows.stream()
                .map(t -> new Saved(t, linesOf.getOrDefault(t.getId(), List.of()), List.of(), false)).toList();
        var dates = new LinkedHashSet<LocalDate>();
        rows.forEach(t -> dates.add(t.getLocalDate()));
        var dayTotals = query.byAmount() ? List.<DayTotal>of() : search.totalsOn(userId, query, dates);
        return new Page(items, hasMore, dayTotals);
    }

    /** How many transactions match, for the "Show 23 results" button. */
    @Transactional(readOnly = true)
    long count(UUID userId, TransactionQuery query) {
        return search.count(userId, query);
    }

    /** How often each category was used from this date onwards, so quick add can show the most used first. */
    @Transactional(readOnly = true)
    public Map<UUID, Long> usesSince(UUID userId, LocalDate from) {
        var uses = new java.util.HashMap<UUID, Long>();
        for (var row : transactions.usesSince(userId, from)) uses.put((UUID) row[0], (Long) row[1]);
        return uses;
    }

    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2);

    /** Deleting twice is fine: the second time there is nothing left to change. */
    @Transactional
    List<Reopened> delete(UUID userId, UUID id) {
        var transaction = transactions.findById(id).filter(t -> t.getUserId().equals(userId))
                .orElseThrow(() -> new ApiException(ApiProblem.NOT_FOUND));
        if (transaction.isDeleted()) return List.of();
        transaction.delete(clock.instant());
        return accounts.replaceEntries(userId, id, transaction.getLocalDate(), List.of());
    }

    private Transaction load(UUID userId, UUID id) {
        var transaction = transactions.findById(id).filter(t -> t.getUserId().equals(userId))
                .orElseThrow(() -> new ApiException(ApiProblem.NOT_FOUND));
        if (transaction.isDeleted()) throw new ApiException(ApiProblem.TRANSACTION_DELETED);
        return transaction;
    }

    private Saved withEntries(Transaction transaction) {
        var lines = accounts.entriesOf(List.of(transaction.getId())).getOrDefault(transaction.getId(), List.of());
        return new Saved(transaction, lines, List.of(), false);
    }

    /**
     * An expense takes money out of its account and income puts it in. A transfer does both, so
     * its two entries add up to zero and the total balance never moves.
     */
    private static List<EntryLine> lines(Details d) {
        return switch (d.type()) {
            case "expense" -> List.of(new EntryLine(d.accountId(), d.amount().negate()));
            case "income" -> List.of(new EntryLine(d.accountId(), d.amount()));
            default -> List.of(new EntryLine(d.fromAccountId(), d.amount().negate()),
                    new EntryLine(d.toAccountId(), d.amount()));
        };
    }

    private Details check(UUID userId, Details d) {
        try {
            ZoneId.of(d.timeZone());
        } catch (DateTimeException e) {
            throw new FieldProblem("timeZone", "Send the phone's time zone, such as Asia/Kolkata.");
        }
        if (d.localDate().isAfter(LocalDate.now(clock.withZone(FURTHEST_AHEAD)))) {
            throw new FieldProblem("localDate", "The date can't be in the future.");
        }
        if (d.type().equals("transfer")) {
            if (d.categoryId() != null) throw new FieldProblem("categoryId", "A transfer has no category.");
            required(d.fromAccountId(), "fromAccountId");
            required(d.toAccountId(), "toAccountId");
            accounts.requireUsable(userId, d.fromAccountId(), "fromAccountId");
            accounts.requireUsable(userId, d.toAccountId(), "toAccountId");
            if (d.fromAccountId().equals(d.toAccountId())) {
                throw new FieldProblem("toAccountId", "Choose two different accounts.");
            }
        } else {
            if (d.categoryId() == null) throw new FieldProblem("categoryId", "Choose a category.");
            required(d.accountId(), "accountId");
            categories.requireUsable(userId, d.categoryId(), d.type());
            accounts.requireUsable(userId, d.accountId(), "accountId");
        }
        var transfer = d.type().equals("transfer");
        // Validation already allows at most 2 decimal places, so this never rounds.
        return new Details(d.type(), d.amount().setScale(2, RoundingMode.UNNECESSARY), d.categoryId(),
                transfer ? null : d.accountId(), transfer ? d.fromAccountId() : null, transfer ? d.toAccountId() : null,
                d.occurredAt(), d.localDate(), d.timeZone(), blankToNull(d.merchant()), blankToNull(d.description()),
                blankToNull(d.paymentMethod()), blankToNull(d.notes()));
    }

    private static void required(UUID accountId, String field) {
        if (accountId == null) throw new FieldProblem(field, "Choose an account.");
    }

    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text.trim();
    }
}
