package app.spendly.transaction;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

import app.spendly.common.FieldProblem;

/**
 * What History asks for: a search word, filters and a sort. Built from the request's query
 * parameters, and refused field by field when one doesn't make sense.
 */
record TransactionQuery(LocalDate from, LocalDate to, String type, List<UUID> categoryIds, UUID accountId,
        BigDecimal amountFrom, BigDecimal amountTo, String search, String sort) {

    static final Set<String> SORTS = Set.of("newest", "oldest", "largest", "smallest");
    static final Set<String> TYPES = Set.of("expense", "income", "transfer");
    static final int SEARCH_MAX = 100;
    private static final Pattern AMOUNT = Pattern.compile("^\\d{1,9}(\\.\\d{1,2})?$");

    static final TransactionQuery ALL = new TransactionQuery(null, null, null, List.of(), null, null, null, null,
            "newest");

    static TransactionQuery of(Map<String, List<String>> params) {
        var from = date(one(params, "from"), "from");
        var to = date(one(params, "to"), "to");
        if (from != null && to != null && from.isAfter(to)) {
            throw new FieldProblem("to", "The end date can't be before the start date.");
        }
        var type = one(params, "type");
        if (type != null && !TYPES.contains(type)) throw new FieldProblem("type", "Choose expenses, income or transfers.");
        var categoryIds = new ArrayList<UUID>();
        for (var raw : params.getOrDefault("categoryId", List.of())) {
            if (!raw.isBlank()) categoryIds.add(uuid(raw, "categoryId"));
        }
        var account = one(params, "accountId");
        var accountId = account == null ? null : uuid(account, "accountId");
        var amountFrom = amount(one(params, "amountFrom"), "amountFrom");
        var amountTo = amount(one(params, "amountTo"), "amountTo");
        if (amountFrom != null && amountTo != null && amountFrom.compareTo(amountTo) > 0) {
            throw new FieldProblem("amountTo", "The highest amount can't be below the lowest.");
        }
        var search = one(params, "search");
        if (search != null && search.length() > SEARCH_MAX) {
            throw new FieldProblem("search", "Search for at most " + SEARCH_MAX + " characters.");
        }
        var sort = Optional.ofNullable(one(params, "sort")).orElse("newest");
        if (!SORTS.contains(sort)) throw new FieldProblem("sort", "Choose newest, oldest, largest or smallest.");
        return new TransactionQuery(from, to, type, List.copyOf(categoryIds), accountId, amountFrom, amountTo, search,
                sort);
    }

    /** Sorted by amount, History is one flat list, so there are no day totals to show. */
    boolean byAmount() {
        return sort.equals("largest") || sort.equals("smallest");
    }

    /** The search read as an exact amount, such as "₹1,250.50" or "250", if it is one. */
    Optional<BigDecimal> searchAmount() {
        if (search == null) return Optional.empty();
        var cleaned = search.replace("₹", "").replace(",", "").replace(" ", "");
        return AMOUNT.matcher(cleaned).matches() ? Optional.of(new BigDecimal(cleaned)) : Optional.empty();
    }

    /** The trimmed value, or null when it's missing or blank. */
    private static String one(Map<String, List<String>> params, String name) {
        var values = params.get(name);
        if (values == null || values.isEmpty()) return null;
        var value = values.getFirst().trim();
        return value.isEmpty() ? null : value;
    }

    private static LocalDate date(String raw, String field) {
        if (raw == null) return null;
        try {
            return LocalDate.parse(raw);
        } catch (DateTimeParseException e) {
            throw new FieldProblem(field, "Use a date such as 2026-12-31.");
        }
    }

    private static UUID uuid(String raw, String field) {
        try {
            return UUID.fromString(raw);
        } catch (IllegalArgumentException e) {
            throw new FieldProblem(field, field.equals("accountId") ? "Choose one of your accounts."
                    : "Choose one of your categories.");
        }
    }

    private static BigDecimal amount(String raw, String field) {
        if (raw == null) return null;
        if (!AMOUNT.matcher(raw).matches()) throw new FieldProblem(field, "Use an amount such as 1250.50.");
        return new BigDecimal(raw);
    }
}
