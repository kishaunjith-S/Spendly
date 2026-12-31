package app.spendly.category;

import java.time.Clock;
import java.util.List;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import app.spendly.common.ApiException;
import app.spendly.common.ApiProblem;
import app.spendly.common.FieldProblem;

/** Categories. Every method takes the owner, so nobody reaches another person's categories. */
@Service
public class CategoryService {

    /** Stands in for "no category to leave out" when checking a new name. */
    private static final UUID NONE = new UUID(0, 0);

    private final CategoryRepository categories;
    private final JdbcTemplate jdbc;
    private final Clock clock;

    CategoryService(CategoryRepository categories, JdbcTemplate jdbc, Clock clock) {
        this.categories = categories;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    record Details(String name, String icon, String colour) {}

    /** A category of the person's own, added after the defaults of its kind. */
    @Transactional
    Category create(UUID userId, String kind, Details details) {
        var name = freeName(userId, kind, details.name(), NONE);
        var category = new Category(userId, kind, name, details.icon(), details.colour(),
                categories.lastPosition(userId, kind) + 1, clock.instant());
        return saved(category);
    }

    /** A stale version means it was changed somewhere else first. */
    @Transactional
    Category update(UUID userId, UUID id, long version, Details details) {
        var category = get(userId, id);
        if (category.getVersion() != version) throw new ApiException(ApiProblem.CONFLICT);
        var name = freeName(userId, category.getKind(), details.name(), id);
        category.change(name, details.icon(), details.colour(), clock.instant());
        return saved(category);
    }

    /** Past transactions keep an archived category; only pickers leave it out. The two Others stay. */
    @Transactional
    Category archive(UUID userId, UUID id) {
        var category = get(userId, id);
        if (category.isFallback()) throw new ApiException(ApiProblem.CANNOT_ARCHIVE_CATEGORY);
        if (!category.isArchived()) category.archive(clock.instant());
        return category;
    }

    @Transactional
    Category restore(UUID userId, UUID id) {
        var category = get(userId, id);
        if (category.isArchived()) {
            if (categories.openNameTaken(userId, category.getKind(), category.getName(), id)) {
                throw new ApiException(ApiProblem.CATEGORY_NAME_TAKEN);
            }
            category.restore(clock.instant());
            saved(category);
        }
        return category;
    }

    private Category get(UUID userId, UUID id) {
        return categories.findByIdAndUserId(id, userId).orElseThrow(() -> new ApiException(ApiProblem.NOT_FOUND));
    }

    private String freeName(UUID userId, String kind, String raw, UUID exceptId) {
        var name = raw.trim();
        if (categories.openNameTaken(userId, kind, name, exceptId)) throw nameTaken();
        return name;
    }

    /** Saved now, so two requests racing for one name give the field problem, not a 500. */
    private Category saved(Category category) {
        try {
            return categories.saveAndFlush(category);
        } catch (DataIntegrityViolationException e) {
            throw nameTaken();
        }
    }

    private static FieldProblem nameTaken() {
        return new FieldProblem("name", "You already have a category called this. Choose another name.");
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
