package app.spendly.account;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import app.spendly.common.ApiException;
import app.spendly.common.ApiProblem;
import app.spendly.common.FieldProblem;

/** Accounts and their balances. Every method takes the owner, so nobody reaches another's accounts. */
@Service
public class AccountService {

    /** Nobody else's ID: used when checking a new account's name against all open accounts. */
    private static final UUID NO_ACCOUNT = new UUID(0, 0);
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2);

    private final AccountRepository accounts;
    private final EntryRepository entries;
    private final Clock clock;

    AccountService(AccountRepository accounts, EntryRepository entries, Clock clock) {
        this.accounts = accounts;
        this.entries = entries;
        this.clock = clock;
    }

    record Details(String name, String type, BigDecimal openingBalance, LocalDate openingDate) {}

    /** One signed amount a transaction puts on one account. */
    public record EntryLine(UUID accountId, BigDecimal amount) {}

    /** An archived account that a change brought back, so the app can say so. */
    public record Reopened(String id, String name) {}

    private static final String RESTORED = " (restored)";

    /** The listed accounts, with every balance worked out in one query. */
    record Totals(List<Account> accounts, Map<UUID, BigDecimal> balances, BigDecimal total, BigDecimal cardDues) {
        BigDecimal balanceOf(Account account) {
            return balances.get(account.getId());
        }
    }

    /** Called once, when someone registers: Cash at ₹0 from today in their time zone. */
    @Transactional
    public void createDefaultCash(UUID userId, ZoneId zone) {
        accounts.save(new Account(userId, "Cash", "cash", ZERO, LocalDate.now(clock.withZone(zone)), true, clock.instant()));
    }

    @Transactional(readOnly = true)
    Totals list(UUID userId, boolean includeArchived) {
        var all = accounts.findByUserIdOrderByCreatedAtAsc(userId);
        var sums = new HashMap<UUID, BigDecimal>();
        for (var row : entries.sumsFor(userId)) sums.put((UUID) row[0], (BigDecimal) row[1]);
        var balances = new HashMap<UUID, BigDecimal>();
        for (var a : all) balances.put(a.getId(), a.getOpeningBalance().add(sums.getOrDefault(a.getId(), ZERO)));
        var open = all.stream().filter(a -> !a.isArchived()).toList();
        var total = open.stream().map(a -> balances.get(a.getId())).reduce(ZERO, BigDecimal::add);
        var cardDues = open.stream().filter(a -> a.getType().equals("credit_card")).map(a -> balances.get(a.getId()))
                .reduce(ZERO, BigDecimal::add);
        return new Totals(includeArchived ? all : open, balances, total, cardDues);
    }

    @Transactional(readOnly = true)
    Account get(UUID userId, UUID accountId) {
        return accounts.findByIdAndUserId(accountId, userId).orElseThrow(() -> new ApiException(ApiProblem.NOT_FOUND));
    }

    @Transactional
    Account create(UUID userId, ZoneId zone, Details details) {
        var clean = check(userId, zone, details, NO_ACCOUNT);
        return accounts.save(new Account(userId, clean.name(), clean.type(), clean.openingBalance(), clean.openingDate(),
                false, clock.instant()));
    }

    @Transactional
    Account update(UUID userId, ZoneId zone, UUID accountId, long version, Details details) {
        var account = get(userId, accountId);
        if (account.getVersion() != version) throw new ApiException(ApiProblem.CONFLICT);
        if (account.isDefaultCash() && !details.type().equals("cash")) {
            throw new FieldProblem("type", "This is your main Cash account, so it stays a cash account.");
        }
        var clean = check(userId, zone, details, accountId);
        account.change(clean.name(), clean.type(), clean.openingBalance(), clean.openingDate(), clock.instant());
        // Money rule 7: an archived account whose balance an edit makes non-zero comes back, so no
        // money is missing from the total.
        if (account.isArchived() && balanceOf(account).signum() != 0) reopen(account);
        return account;
    }

    @Transactional
    Account archive(UUID userId, UUID accountId) {
        var account = get(userId, accountId);
        if (account.isDefaultCash()) throw new ApiException(ApiProblem.CANNOT_ARCHIVE);
        if (balanceOf(account).signum() != 0) throw new ApiException(ApiProblem.BALANCE_NOT_ZERO);
        if (!account.isArchived()) account.archive(clock.instant());
        return account;
    }

    @Transactional
    Account restore(UUID userId, UUID accountId) {
        var account = get(userId, accountId);
        if (account.isArchived()) {
            if (accounts.openNameTaken(userId, account.getName(), accountId)) throw new ApiException(ApiProblem.NAME_TAKEN);
            account.restore(clock.instant());
        }
        return account;
    }

    /** Refuses an account that doesn't exist or isn't this person's. Archived ones are allowed. */
    @Transactional(readOnly = true)
    public void requireUsable(UUID userId, UUID accountId, String field) {
        if (accounts.findByIdAndUserId(accountId, userId).isEmpty()) {
            throw new FieldProblem(field, "Choose one of your accounts.");
        }
    }

    /**
     * Replaces a transaction's entries in the caller's database transaction. Then every archived
     * account it touched, before or after, reopens if its balance is no longer zero, so money never
     * disappears from the total. An empty list removes the entries, as a delete does.
     */
    @Transactional
    public List<Reopened> replaceEntries(UUID userId, UUID transactionId, LocalDate localDate, List<EntryLine> lines) {
        var touched = new LinkedHashSet<UUID>();
        for (var old : entries.findByTransactionId(transactionId)) touched.add(old.getAccountId());
        entries.deleteByTransaction(transactionId);
        for (var line : lines) {
            requireUsable(userId, line.accountId(), "accountId");
            entries.save(new AccountEntry(userId, transactionId, line.accountId(), line.amount(), localDate));
            touched.add(line.accountId());
        }
        entries.flush();
        var reopened = new java.util.ArrayList<Reopened>();
        for (var accountId : touched) {
            var account = get(userId, accountId);
            if (account.isArchived() && balanceOf(account).signum() != 0) {
                reopen(account);
                reopened.add(new Reopened(account.getId().toString(), account.getName()));
            }
        }
        return reopened;
    }

    /** The account an income or expense was recorded against, or null once its entries are gone. */
    @Transactional(readOnly = true)
    public UUID accountOfEntry(UUID transactionId) {
        var found = entries.findByTransactionId(transactionId);
        return found.isEmpty() ? null : found.getFirst().getAccountId();
    }

    /** The account of each transaction's first entry, in one query: for listing many at once. */
    @Transactional(readOnly = true)
    public Map<UUID, UUID> accountsOfEntries(java.util.Collection<UUID> transactionIds) {
        var result = new HashMap<UUID, UUID>();
        if (transactionIds.isEmpty()) return result;
        for (var entry : entries.findByTransactionIdIn(transactionIds)) {
            result.putIfAbsent(entry.getTransactionId(), entry.getAccountId());
        }
        return result;
    }

    private void reopen(Account account) {
        if (accounts.openNameTaken(account.getUserId(), account.getName(), account.getId())) {
            var name = account.getName();
            var room = 40 - RESTORED.length();
            account.restoreAs((name.length() > room ? name.substring(0, room).trim() : name) + RESTORED, clock.instant());
        } else {
            account.restore(clock.instant());
        }
    }

    /** Opening balance plus entries from the opening date onwards. Never stored (money rule 3). */
    BigDecimal balanceOf(Account account) {
        return account.getOpeningBalance().add(entries.sumFrom(account.getId(), account.getOpeningDate()));
    }

    static boolean canArchive(Account account, BigDecimal balance) {
        return !account.isDefaultCash() && balance.signum() == 0;
    }

    private Details check(UUID userId, ZoneId zone, Details details, UUID exceptId) {
        var name = details.name().trim();
        if (accounts.openNameTaken(userId, name, exceptId)) {
            throw new FieldProblem("name", "You already have an account called this. Choose another name.");
        }
        // A day's allowance, so someone just past midnight elsewhere isn't refused.
        if (details.openingDate().isAfter(LocalDate.now(clock.withZone(zone)).plusDays(1))) {
            throw new FieldProblem("openingDate", "The starting date can't be in the future.");
        }
        // Validation already allows at most 2 decimal places, so this never rounds.
        return new Details(name, details.type(), details.openingBalance().setScale(2, RoundingMode.UNNECESSARY),
                details.openingDate());
    }
}
