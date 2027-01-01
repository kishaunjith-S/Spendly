package app.spendly.budget;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.Clock;
import java.time.Instant;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import app.spendly.category.CategoryService;

/** One overall monthly budget and one per expense category, each carrying forward from its month. */
@Service
public class BudgetService {

    /** A budget in force: its amount and the month it started. */
    public record Budget(UUID categoryId, BigDecimal amount, YearMonth startMonth) {}

    /** Every budget in force in a month. overall is null when there's none. */
    public record Month(YearMonth month, Budget overall, List<Budget> categories) {}

    private final JdbcTemplate jdbc;
    private final CategoryService categories;
    private final Clock clock;

    BudgetService(JdbcTemplate jdbc, CategoryService categories, Clock clock) {
        this.jdbc = jdbc;
        this.categories = categories;
        this.clock = clock;
    }

    /** For each budget, the latest row at or before the month; one with no amount means none. */
    @Transactional(readOnly = true)
    public Month inForce(UUID userId, YearMonth month) {
        var rows = jdbc.query("""
                select distinct on (category_id) category_id, amount, start_month from budgets
                where user_id = ? and start_month <= ?
                order by category_id nulls first, start_month desc""",
                (rs, n) -> new Budget(rs.getObject(1, UUID.class), rs.getBigDecimal(2),
                        YearMonth.from(rs.getDate(3).toLocalDate())),
                userId, Date.valueOf(month.atDay(1)));
        Budget overall = null;
        var byCategory = new ArrayList<Budget>();
        for (var budget : rows) {
            if (budget.amount() == null) continue;
            if (budget.categoryId() == null) overall = budget;
            else byCategory.add(budget);
        }
        return new Month(month, overall, byCategory);
    }

    /**
     * Sets (or, with no amount, removes) a budget from a month onwards. Its later changes go, so it
     * carries on until changed again; earlier months keep theirs.
     */
    @Transactional
    public Month set(UUID userId, UUID categoryId, BigDecimal amount, YearMonth from) {
        if (categoryId != null) categories.requireUsable(userId, categoryId, "expense");
        var start = Date.valueOf(from.atDay(1));
        jdbc.update("delete from budgets where user_id = ? and category_id is not distinct from ? and start_month >= ?",
                userId, categoryId, start);
        jdbc.update("insert into budgets (id, user_id, category_id, start_month, amount, created_at) values (?, ?, ?, ?, ?, ?)",
                UUID.randomUUID(), userId, categoryId, start, amount, java.sql.Timestamp.from(Instant.now(clock)));
        return inForce(userId, from);
    }
}
