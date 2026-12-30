package app.spendly.account;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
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
import app.spendly.user.UserService;

@RestController
@RequestMapping("/api/v1/accounts")
class AccountController {

    static final String TYPES = "cash|savings|current|credit_card|wallet|other";

    record AccountRequest(
            @NotBlank @Size(max = 40) String name,
            @NotBlank @Pattern(regexp = TYPES, message = "Choose one of the account types.") String type,
            @NotNull @Digits(integer = 17, fraction = 2, message = "Use an amount such as 1250.50.")
            BigDecimal openingBalance,
            @NotNull LocalDate openingDate,
            Long version) {

        AccountService.Details details() {
            return new AccountService.Details(name, type, openingBalance, openingDate);
        }
    }

    record AccountView(String id, String name, String type, String currency, BigDecimal openingBalance,
            LocalDate openingDate, BigDecimal balance, boolean archived, boolean defaultCash, boolean canArchive,
            long version) {}

    record AccountList(List<AccountView> accounts, BigDecimal total, BigDecimal cardDues) {}

    private final AccountService accounts;
    private final UserService users;

    AccountController(AccountService accounts, UserService users) {
        this.accounts = accounts;
        this.users = users;
    }

    private AccountView view(Account account) {
        return view(account, accounts.balanceOf(account));
    }

    private static AccountView view(Account account, BigDecimal balance) {
        return new AccountView(account.getId().toString(), account.getName(), account.getType(), account.getCurrency(),
                account.getOpeningBalance(), account.getOpeningDate(), balance, account.isArchived(),
                account.isDefaultCash(), AccountService.canArchive(account, balance), account.getVersion());
    }

    /** A malformed ID is just another account that doesn't exist. */
    private static UUID id(String raw) {
        try {
            return UUID.fromString(raw);
        } catch (IllegalArgumentException e) {
            throw new ApiException(ApiProblem.NOT_FOUND);
        }
    }

    @GetMapping
    AccountList list(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue = "false") boolean includeArchived) {
        var result = accounts.list(users.current(jwt).getId(), includeArchived);
        return new AccountList(result.accounts().stream().map(a -> view(a, result.balanceOf(a))).toList(), result.total(),
                result.cardDues());
    }

    @GetMapping("/{id}")
    AccountView get(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return view(accounts.get(users.current(jwt).getId(), id(id)));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    AccountView create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AccountRequest request) {
        var user = users.current(jwt);
        return view(accounts.create(user.getId(), ZoneId.of(user.getTimeZone()), request.details()));
    }

    @PutMapping("/{id}")
    AccountView update(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
            @Valid @RequestBody AccountRequest request) {
        var user = users.current(jwt);
        if (request.version() == null) throw new app.spendly.common.FieldProblem("version", "Send the version you edited.");
        return view(accounts.update(user.getId(), ZoneId.of(user.getTimeZone()), id(id), request.version(),
                request.details()));
    }

    @PostMapping("/{id}/archive")
    AccountView archive(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return view(accounts.archive(users.current(jwt).getId(), id(id)));
    }

    @PostMapping("/{id}/restore")
    AccountView restore(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return view(accounts.restore(users.current(jwt).getId(), id(id)));
    }
}
