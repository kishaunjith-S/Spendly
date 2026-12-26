package app.spendly.common;

import java.util.List;
import java.util.Map;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.http.ProblemDetail;

/** Builds the one error format described in the Phase 3 design, section 7.4. */
public final class Problems {

    private Problems() {}

    public static ProblemDetail of(ApiProblem problem, HttpServletRequest request) {
        var body = ProblemDetail.forStatusAndDetail(problem.status(), problem.detail());
        body.setTitle(problem.title()); // type stays about:blank, the default
        body.setInstance(java.net.URI.create(request.getRequestURI()));
        body.setProperty("code", problem.code());
        body.setProperty("requestId", RequestIds.current(request));
        return body;
    }

    /** A validation problem with one entry per field: {"field": "amount", "message": "..."}. */
    public static ProblemDetail validation(List<Map<String, String>> errors, HttpServletRequest request) {
        var body = of(ApiProblem.VALIDATION, request);
        body.setProperty("errors", errors);
        return body;
    }
}
