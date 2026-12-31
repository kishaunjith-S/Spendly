package app.spendly.category;

import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import app.spendly.common.FieldProblem;

/** Categories. Every method takes the owner, so nobody reaches another person's categories. */
@Service
public class CategoryService {

    private final CategoryRepository categories;
    private final JdbcTemplate jdbc;

    CategoryService(CategoryRepository categories, JdbcTemplate jdbc) {
        this.categories = categories;
        this.jdbc = jdbc;
    }

    /**
     * Called once, when someone registers. The list itself lives in the database function,
     * which the V6 migration also used for people who registered earlier, so there is one list.
     */
    @Transactional
    public void createDefaults(UUID userId) {
        jdbc.queryForList("select copy_default_categories(?)", userId);
    }

    /**
     * Refuses a category that doesn't exist, isn't this person's, or is the wrong kind for the
     * transaction. Archived ones are allowed: a queued expense may predate the archiving.
     */
    @Transactional(readOnly = true)
    public Category requireUsable(UUID userId, UUID categoryId, String kind) {
        var category = categories.findByIdAndUserId(categoryId, userId)
                .orElseThrow(() -> new FieldProblem("categoryId", "Choose one of your categories."));
        if (!category.getKind().equals(kind)) {
            throw new FieldProblem("categoryId", kind.equals("income") ? "Choose an income category."
                    : "Choose an expense category.");
        }
        return category;
    }

    @Transactional(readOnly = true)
    List<Category> list(UUID userId, boolean includeArchived) {
        var all = categories.findByUserIdOrderByKindAscPositionAsc(userId);
        return includeArchived ? all : all.stream().filter(c -> !c.isArchived()).toList();
    }
}
