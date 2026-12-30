package app.spendly.category;

import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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

    @Transactional(readOnly = true)
    List<Category> list(UUID userId, boolean includeArchived) {
        var all = categories.findByUserIdOrderByKindAscPositionAsc(userId);
        return includeArchived ? all : all.stream().filter(c -> !c.isArchived()).toList();
    }
}
