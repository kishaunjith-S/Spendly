package app.spendly.common;

import java.util.List;
import java.util.Map;

import jakarta.servlet.http.HttpServletRequest;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.lang.Nullable;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Turns every exception into the one error format. Spring's base class already recognises the
 * standard web errors (bad JSON, wrong method and so on); this class gives them our wording.
 */
@RestControllerAdvice
class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        var errors = ex.getBindingResult().getFieldErrors().stream()
                .map(error -> Map.of("field", error.getField(), "message", String.valueOf(error.getDefaultMessage())))
                .toList();
        return respond(Problems.validation(errors, servlet(request)));
    }

    /** An amount sent as a JSON number, or as text that isn't a number, is a field error; other bad JSON isn't. */
    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        for (Throwable cause = ex; cause != null; cause = cause.getCause()) {
            if (cause instanceof tools.jackson.databind.exc.MismatchedInputException mismatch
                    && mismatch.getTargetType() == java.math.BigDecimal.class && !mismatch.getPath().isEmpty()) {
                var field = mismatch.getPath().getLast().getPropertyName();
                if (field != null) {
                    return respond(Problems.validation(
                            List.of(Map.of("field", field, "message", JsonConfig.AMOUNT_AS_TEXT)), servlet(request)));
                }
            }
        }
        return super.handleHttpMessageNotReadable(ex, headers, status, request);
    }

    /** Every other standard web error passes through here. */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(Exception ex, @Nullable Object body,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        var problem = switch (ex) {
            case HttpRequestMethodNotSupportedException e -> ApiProblem.METHOD_NOT_ALLOWED;
            case HttpMediaTypeNotSupportedException e -> ApiProblem.UNSUPPORTED_MEDIA_TYPE;
            case NoResourceFoundException e -> ApiProblem.NOT_FOUND;
            default -> status.value() == 404 ? ApiProblem.NOT_FOUND
                    : status.is4xxClientError() ? ApiProblem.UNREADABLE : ApiProblem.INTERNAL;
        };
        if (problem == ApiProblem.INTERNAL) log.error("Request failed", ex);
        return ResponseEntity.status(problem.status()).headers(headers)
                .body(Problems.of(problem, servlet(request)));
    }

    @ExceptionHandler(ApiException.class)
    ResponseEntity<Object> known(ApiException ex, HttpServletRequest request) {
        var body = Problems.of(ex.problem(), request);
        if (ex instanceof RateLimiter.TooManyRequests limited) {
            return ResponseEntity.status(body.getStatus())
                    .header(HttpHeaders.RETRY_AFTER, String.valueOf(limited.retryAfterSeconds())).body(body);
        }
        return respond(body);
    }

    @ExceptionHandler(FieldProblem.class)
    ResponseEntity<Object> field(FieldProblem ex, HttpServletRequest request) {
        return respond(Problems.validation(List.of(Map.of("field", ex.field(), "message", ex.getMessage())), request));
    }

    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<Object> forbidden(HttpServletRequest request) {
        return respond(Problems.of(ApiProblem.FORBIDDEN, request));
    }

    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    ResponseEntity<Object> conflict(HttpServletRequest request) {
        return respond(Problems.of(ApiProblem.CONFLICT, request));
    }

    /** Anything unexpected: the real error goes to the log with the request ID, never to the caller. */
    @ExceptionHandler(Exception.class)
    ResponseEntity<Object> unexpected(Exception ex, HttpServletRequest request) {
        if (ex instanceof org.springframework.dao.DataAccessException) {
            // A database error can quote the whole row ("Failing row contains (… 250.00, merchant …)"),
            // so only its kind and SQL state are logged, never its message (Phase 1 section 9).
            log.error("Request failed: {} (SQL state {})", ex.getClass().getSimpleName(), sqlState(ex));
        } else {
            log.error("Request failed", ex);
        }
        return respond(Problems.of(ApiProblem.INTERNAL, request));
    }

    private static String sqlState(Throwable ex) {
        for (var cause = ex; cause != null; cause = cause.getCause()) {
            if (cause instanceof java.sql.SQLException sql && sql.getSQLState() != null) return sql.getSQLState();
        }
        return "unknown";
    }

    private static ResponseEntity<Object> respond(ProblemDetail body) {
        return ResponseEntity.status(body.getStatus()).body(body);
    }

    private static HttpServletRequest servlet(WebRequest request) {
        return ((ServletWebRequest) request).getRequest();
    }
}
