package app.spendly.transaction;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.data.domain.PageRequest;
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
    private final Clock clock;

    TransactionService(TransactionRepository transactions, AccountService accounts, CategoryService categories,
            Clock clock) {
        this.transactions = transactions;
        this.accounts = accounts;
        this.categories = categories;
        this.clock = clock;
    }

    record Details(String type, BigDecimal amount, UUID categoryId, UUID accountId, Instant occurredAt,
            LocalDate localDate, String timeZone, String merchant, String description, String paymentMethod,
            String notes) {}

    record Saved(Transaction transaction, UUID accountId, List<Reopened> reopened, boolean created) {}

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
        var reopened = accounts.replaceEntries(userId, id, clean.localDate(), lines(clean));
        return new Saved(transaction, clean.accountId(), reopened, true);
    }

    /** The saved copy of this ID, 410 if it was deleted, 409 if it is someone else's, or null. */
    @Transactional(readOnly = true)
    Saved existing(UUID userId, UUID id) {
        var found = transactions.findById(id);
        if (found.isEmpty()) return null;
        var transaction = found.get();
        if (!transaction.getUserId().equals(userId)) throw new ApiException(ApiProblem.CONFLICT);
        if (transaction.isDeleted()) throw new ApiException(ApiProblem.TRANSACTION_DELETED);
        return new Saved(transaction, accountOf(transaction), List.of(), false);
    }

    @Transactional(readOnly = true)
    Saved get(UUID userId, UUID id) {
        var transaction = load(userId, id);
        return new Saved(transaction, accountOf(transaction), List.of(), false);
    }

    /** Changes everything but the ID and kind of record; a stale version means someone else changed it first. */
    @Transactional
    Saved update(UUID userId, UUID id, long version, Details details) {
        var transaction = load(userId, id);
        if (transaction.getVersion() != version) throw new ApiException(ApiProblem.CONFLICT);
        var clean = check(userId, details);
        transaction.apply(clean, clock.instant());
        transactions.saveAndFlush(transaction);
        var reopened = accounts.replaceEntries(userId, id, clean.localDate(), lines(clean));
        return new Saved(transaction, clean.accountId(), reopened, false);
    }

    record DayTotal(LocalDate date, BigDecimal spending, BigDecimal income) {}

    record Page(List<Saved> items, boolean hasMore, List<DayTotal> dayTotals) {}

    /**
     * One page of History. Each date on the page gets its totals over the whole day, so a day
     * that runs onto the next page still shows the right figure.
     */
    @Transactional(readOnly = true)
    Page page(UUID userId, int page, int size) {
        var slice = transactions.findByUserIdAndDeletedAtIsNullOrderByLocalDateDescOccurredAtDescIdDesc(userId,
                PageRequest.of(page, size));
        var rows = slice.getContent();
        var accountOf = accounts.accountsOfEntries(rows.stream().map(Transaction::getId).toList());
        var items = rows.stream().map(t -> new Saved(t, accountOf.get(t.getId()), List.of(), false)).toList();

        var dates = new LinkedHashSet<LocalDate>();
        rows.forEach(t -> dates.add(t.getLocalDate()));
        var totals = new LinkedHashMap<LocalDate, BigDecimal[]>();
        for (var date : dates) totals.put(date, new BigDecimal[] {ZERO, ZERO});
        if (!dates.isEmpty()) {
            for (var row : transactions.totalsOn(userId, dates)) {
                totals.get((LocalDate) row[0])[row[1].equals("expense") ? 0 : 1] = (BigDecimal) row[2];
            }
        }
        var dayTotals = new ArrayList<DayTotal>();
        totals.forEach((date, sums) -> dayTotals.add(new DayTotal(date, sums[0], sums[1])));
        return new Page(items, slice.hasNext(), dayTotals);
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

    private UUID accountOf(Transaction transaction) {
        return accounts.accountOfEntry(transaction.getId());
    }

    /** An expense takes money out of its account, income puts it in. */
    private static List<EntryLine> lines(Details d) {
        var signed = d.type().equals("expense") ? d.amount().negate() : d.amount();
        return List.of(new EntryLine(d.accountId(), signed));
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
        categories.requireUsable(userId, d.categoryId(), d.type());
        accounts.requireUsable(userId, d.accountId(), "accountId");
        // Validation already allows at most 2 decimal places, so this never rounds.
        return new Details(d.type(), d.amount().setScale(2, RoundingMode.UNNECESSARY), d.categoryId(), d.accountId(),
                d.occurredAt(), d.localDate(), d.timeZone(), blankToNull(d.merchant()), blankToNull(d.description()),
                blankToNull(d.paymentMethod()), blankToNull(d.notes()));
    }

    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text.trim();
    }
}
