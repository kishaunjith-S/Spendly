package app.spendly;

import java.math.BigDecimal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Exists only in tests: each address triggers one kind of error, so its response can be checked. */
@RestController
@RequestMapping("/test")
class ProbeController {

    record Probe(@NotNull @Positive BigDecimal amount, @NotBlank String name) {}

    @PostMapping("/validate")
    Probe validate(@Valid @RequestBody Probe probe) {
        return probe;
    }

    @GetMapping("/fail")
    void fail() {
        throw new IllegalStateException("secret-internal-detail");
    }

    @GetMapping("/forbidden")
    void forbidden() {
        throw new AccessDeniedException("internal reason");
    }

    @GetMapping("/conflict")
    void conflict() {
        throw new ObjectOptimisticLockingFailureException(Object.class, "id");
    }
}
