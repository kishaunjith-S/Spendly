package app.spendly.budget;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import app.spendly.common.FieldProblem;
import app.spendly.user.UserService;

@RestController
@RequestMapping("/api/v1/budgets")
class BudgetController {

    /** No categoryId: the overall budget. No amount: no budget from startMonth on. */
    record BudgetChange(
            UUID categoryId,
            @DecimalMin(value = "0.01", message = "Enter an amount above zero.")
            @Digits(integer = 9, fraction = 2, message = "Use an amount such as 8000 or 2500.50.") BigDecimal amount,
            String startMonth) {}

    private final BudgetService budgets;
    private final UserService users;

    BudgetController(BudgetService budgets, UserService users) {
        this.budgets = budgets;
        this.users = users;
    }

    @GetMapping
    BudgetService.Month month(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) String month) {
        return budgets.inForce(users.current(jwt).getId(), month(month, "month"));
    }

    @PutMapping
    BudgetService.Month set(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody BudgetChange change) {
        var from = month(change.startMonth(), "startMonth");
        return budgets.set(users.current(jwt).getId(), change.categoryId(), change.amount(), from);
    }

    static YearMonth month(String raw, String field) {
        if (raw != null && raw.matches("\\d{4}-\\d{2}")) {
            try {
                return YearMonth.parse(raw);
            } catch (DateTimeParseException e) {
                // a month such as 2026-13: refused below
            }
        }
        throw new FieldProblem(field, "Use a month such as 2026-12.");
    }
}
