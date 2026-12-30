package app.spendly.category;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import app.spendly.user.UserService;

@RestController
@RequestMapping("/api/v1/categories")
class CategoryController {

    record CategoryView(String id, String kind, String name, String icon, String colour, int position,
            boolean fallback, boolean archived, long recentUses, long version) {}

    record CategoryList(List<CategoryView> categories) {}

    private final CategoryService categories;
    private final UserService users;

    CategoryController(CategoryService categories, UserService users) {
        this.categories = categories;
        this.users = users;
    }

    @GetMapping
    CategoryList list(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue = "false") boolean includeArchived) {
        var userId = users.current(jwt).getId();
        return new CategoryList(categories.list(userId, includeArchived).stream()
                .map(c -> new CategoryView(c.getId().toString(), c.getKind(), c.getName(), c.getIcon(), c.getColour(),
                        c.getPosition(), c.isFallback(), c.isArchived(), 0, c.getVersion()))
                .toList());
    }
}
