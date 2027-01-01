package app.spendly.transaction;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

import app.spendly.transaction.TransactionService.DayTotal;

/**
 * History's queries. The page, its day totals and the count all use the same filter, so the
 * "Show 23 results" button always agrees with the list it opens.
 *
 * <p>The account filter reads account_entries directly: asking the account module for every
 * transaction ID on an account would grow without limit (ruling in the 6b plan).
 */
@Component
class TransactionSearch {

    private final NamedParameterJdbcTemplate jdbc;

    TransactionSearch(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Up to size + 1 IDs in the query's order; the extra one only says there's another page. */
    List<UUID> ids(UUID userId, TransactionQuery q, int page, int size) {
        var params = new MapSqlParameterSource();
        var sql = "select t.id from transactions t where " + where(userId, q, params) + " order by " + order(q.sort())
                + " limit :limit offset :offset";
        params.addValue("limit", size + 1).addValue("offset", (long) page * size);
        return jdbc.queryForList(sql, params, UUID.class);
    }

    /** For each date, its spending and income over every matching transaction. Transfers are never either. */
    List<DayTotal> totalsOn(UUID userId, TransactionQuery q, Collection<LocalDate> dates) {
        if (dates.isEmpty()) return List.of();
        var params = new MapSqlParameterSource();
        var sql = """
                select t.local_date,
                       coalesce(sum(t.amount) filter (where t.type = 'expense'), 0) as spending,
                       coalesce(sum(t.amount) filter (where t.type = 'income'), 0) as income
                from transactions t where %s and t.local_date in (:dates)
                group by t.local_date""".formatted(where(userId, q, params));
        params.addValue("dates", dates.stream().map(Date::valueOf).toList());
        var byDate = new java.util.HashMap<LocalDate, DayTotal>();
        jdbc.query(sql, params, (rs, n) -> byDate.put(rs.getDate(1).toLocalDate(),
                new DayTotal(rs.getDate(1).toLocalDate(), money(rs.getBigDecimal(2)), money(rs.getBigDecimal(3)))));
        var totals = new ArrayList<DayTotal>();
        for (var date : dates) totals.add(byDate.getOrDefault(date, new DayTotal(date, money(null), money(null))));
        return totals;
    }

    /** One category's spending in a month. */
    record CategorySpending(UUID categoryId, BigDecimal spending) {}

    /** Home's month: spending and income by local date, and spending per category, largest first. */
    record Summary(YearMonth month, BigDecimal spending, BigDecimal income, List<CategorySpending> categories,
            YearMonth firstMonth) {}

    Summary summary(UUID userId, YearMonth month) {
        var params = new MapSqlParameterSource().addValue("user", userId)
                .addValue("from", Date.valueOf(month.atDay(1))).addValue("to", Date.valueOf(month.atEndOfMonth()));
        var inMonth = "t.user_id = :user and t.deleted_at is null and t.local_date between :from and :to";
        var totals = jdbc.queryForMap("""
                select coalesce(sum(t.amount) filter (where t.type = 'expense'), 0) as spending,
                       coalesce(sum(t.amount) filter (where t.type = 'income'), 0) as income
                from transactions t where\s""" + inMonth, params);
        var categories = jdbc.query("""
                select t.category_id, sum(t.amount) as spending from transactions t
                where %s and t.type = 'expense'
                group by t.category_id order by spending desc, t.category_id""".formatted(inMonth), params,
                (rs, n) -> new CategorySpending(rs.getObject(1, UUID.class), money(rs.getBigDecimal(2))));
        var first = jdbc.queryForObject(
                "select min(t.local_date) from transactions t where t.user_id = :user and t.deleted_at is null",
                params, Date.class);
        return new Summary(month, money((BigDecimal) totals.get("spending")), money((BigDecimal) totals.get("income")),
                categories, first == null ? null : YearMonth.from(first.toLocalDate()));
    }

    long count(UUID userId, TransactionQuery q) {
        var params = new MapSqlParameterSource();
        var count = jdbc.queryForObject("select count(*) from transactions t where " + where(userId, q, params), params,
                Long.class);
        return count == null ? 0 : count;
    }

    private static BigDecimal money(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(2);
    }

    private static String where(UUID userId, TransactionQuery q, MapSqlParameterSource params) {
        var clauses = new ArrayList<String>();
        clauses.add("t.user_id = :user");
        clauses.add("t.deleted_at is null");
        params.addValue("user", userId);
        if (q.from() != null) {
            clauses.add("t.local_date >= :from");
            params.addValue("from", Date.valueOf(q.from()));
        }
        if (q.to() != null) {
            clauses.add("t.local_date <= :to");
            params.addValue("to", Date.valueOf(q.to()));
        }
        if (q.type() != null) {
            clauses.add("t.type = :type");
            params.addValue("type", q.type());
        }
        if (!q.categoryIds().isEmpty()) {
            clauses.add("t.category_id in (:categories)");
            params.addValue("categories", q.categoryIds());
        }
        if (q.accountId() != null) {
            clauses.add("exists (select 1 from account_entries e where e.transaction_id = t.id"
                    + " and e.user_id = :user and e.account_id = :account)");
            params.addValue("account", q.accountId());
        }
        if (q.amountFrom() != null) {
            clauses.add("t.amount >= :amountFrom");
            params.addValue("amountFrom", q.amountFrom());
        }
        if (q.amountTo() != null) {
            clauses.add("t.amount <= :amountTo");
            params.addValue("amountTo", q.amountTo());
        }
        if (q.search() != null) {
            var text = "(t.merchant ilike :pattern escape '\\' or t.description ilike :pattern escape '\\'"
                    + " or t.notes ilike :pattern escape '\\'";
            params.addValue("pattern", "%" + escapeLike(q.search()) + "%");
            var amount = q.searchAmount();
            if (amount.isPresent()) {
                text += " or t.amount = :searchAmount";
                params.addValue("searchAmount", amount.get());
            }
            clauses.add(text + ")");
        }
        return String.join(" and ", clauses);
    }

    /** So "50%" means those three characters, not "50 followed by anything". */
    static String escapeLike(String text) {
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static String order(String sort) {
        return switch (sort) {
            case "oldest" -> "t.local_date, t.occurred_at, t.id";
            case "largest" -> "t.amount desc, t.local_date desc, t.occurred_at desc, t.id desc";
            case "smallest" -> "t.amount, t.local_date desc, t.occurred_at desc, t.id desc";
            default -> "t.local_date desc, t.occurred_at desc, t.id desc";
        };
    }
}
