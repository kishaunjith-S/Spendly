package app.spendly.category;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import app.spendly.common.ApiException;
import app.spendly.common.ApiProblem;
import app.spendly.common.FieldProblem;
import app.spendly.transaction.TransactionService;
import app.spendly.user.User;
import app.spendly.user.UserService;

@RestController
@RequestMapping("/api/v1/categories")
class CategoryController {

    static final String COLOURS = "blue|green|amber|coral|violet|teal";
    /** The app draws a fixed set of icons; the server only checks the name's shape (6b plan ruling). */
    static final String ICON = "^[a-z][a-z-]{0,29}$";

    record CategoryView(String id, String kind, String name, String icon, String colour, int position,
            boolean fallback, boolean archived, long recentUses, long version) {}

    record CategoryList(List<CategoryView> categories) {}

    record NewCategory(
            @NotNull @Pattern(regexp = "expense|income", message = "Choose expense or income.") String kind,
            @NotBlank(message = "Give the category a name.") @Size(max = 30, message = "Use at most 30 characters.")
            String name,
            @NotNull @Pattern(regexp = ICON, message = "Choose one of the icons.") String icon,
            @NotNull @Pattern(regexp = COLOURS, message = "Choose one of the colours.") String colour) {}

    record CategoryChange(
            @NotBlank(message = "Give the category a name.") @Size(max = 30, message = "Use at most 30 characters.")
            String name,
            @NotNull @Pattern(regexp = ICON, message = "Choose one of the icons.") String icon,
            @NotNull @Pattern(regexp = COLOURS, message = "Choose one of the colours.") String colour,
            Long version) {}

    private final CategoryService categories;
    private final UserService users;
    private final TransactionService transactions;
    private final Clock clock;

    CategoryController(CategoryService categories, UserService users, TransactionService transactions, Clock clock) {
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
        var uses = uses(user);
        return new CategoryList(categories.list(user.getId(), includeArchived).stream().map(c -> view(c, uses)).toList());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    CategoryView create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody NewCategory request) {
        var user = users.current(jwt);
        var category = categories.create(user.getId(), request.kind(),
                new CategoryService.Details(request.name(), request.icon(), request.colour()));
        return view(category, uses(user));
    }

    @PutMapping("/{id}")
    CategoryView update(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
            @Valid @RequestBody CategoryChange request) {
        if (request.version() == null) throw new FieldProblem("version", "Send the version you edited.");
        var user = users.current(jwt);
        var category = categories.update(user.getId(), id(id), request.version(),
                new CategoryService.Details(request.name(), request.icon(), request.colour()));
        return view(category, uses(user));
    }

    @PostMapping("/{id}/archive")
    CategoryView archive(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        var user = users.current(jwt);
        return view(categories.archive(user.getId(), id(id)), uses(user));
    }

    @PostMapping("/{id}/restore")
    CategoryView restore(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        var user = users.current(jwt);
        return view(categories.restore(user.getId(), id(id)), uses(user));
    }

    private Map<UUID, Long> uses(User user) {
        var today = LocalDate.now(clock.withZone(ZoneId.of(user.getTimeZone())));
        return transactions.usesSince(user.getId(), today.minusDays(RECENT_DAYS));
    }

    private static CategoryView view(Category c, Map<UUID, Long> uses) {
        return new CategoryView(c.getId().toString(), c.getKind(), c.getName(), c.getIcon(), c.getColour(),
                c.getPosition(), c.isFallback(), c.isArchived(), uses.getOrDefault(c.getId(), 0L), c.getVersion());
    }

    /** A malformed ID is just another category that doesn't exist. */
    private static UUID id(String raw) {
        try {
            return UUID.fromString(raw);
        } catch (IllegalArgumentException e) {
            throw new ApiException(ApiProblem.NOT_FOUND);
        }
    }
}
