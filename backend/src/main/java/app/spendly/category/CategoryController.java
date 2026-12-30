package app.spendly.category;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import app.spendly.transaction.TransactionService;
import app.spendly.user.UserService;

@RestController
@RequestMapping("/api/v1/categories")
class CategoryController {

    record CategoryView(String id, String kind, String name, String icon, String colour, int position,
            boolean fallback, boolean archived, long recentUses, long version) {}

    record CategoryList(List<CategoryView> categories) {}

    private final CategoryService categories;
    private final UserService users;
    private final TransactionService transactions;
    private final java.time.Clock clock;

    CategoryController(CategoryService categories, UserService users, TransactionService transactions,
            java.time.Clock clock) {
        this.categories = categories;
        this.users = users;
        this.transactions = transactions;
        this.clock = clock;
    }

    /** Quick add shows the categories used most in this many recent days first. */
    static final int RECENT_DAYS = 90;

    @GetMapping
    CategoryList list(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue = "false") boolean includeArchived) {
        var user = users.current(jwt);
        var today = java.time.LocalDate.now(clock.withZone(java.time.ZoneId.of(user.getTimeZone())));
        var uses = transactions.usesSince(user.getId(), today.minusDays(RECENT_DAYS));
        return new CategoryList(categories.list(user.getId(), includeArchived).stream()
                .map(c -> new CategoryView(c.getId().toString(), c.getKind(), c.getName(), c.getIcon(), c.getColour(),
                        c.getPosition(), c.isFallback(), c.isArchived(), uses.getOrDefault(c.getId(), 0L),
                        c.getVersion()))
                .toList());
    }
}
