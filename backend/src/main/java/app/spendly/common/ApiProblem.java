package app.spendly.common;

import org.springframework.http.HttpStatus;

/**
 * Every kind of error the API can return. Apps decide what to do from {@code code};
 * the title and detail are plain wording a person can read.
 */
public enum ApiProblem {

    VALIDATION(HttpStatus.BAD_REQUEST, "validation", "Some fields need attention",
            "Check the highlighted fields and try again."),
    UNREADABLE(HttpStatus.BAD_REQUEST, "unreadable", "The request couldn't be read",
            "Check that the request is valid JSON."),
    UNAUTHENTICATED(HttpStatus.UNAUTHORIZED, "unauthenticated", "Please log in",
            "Log in and try again."),
    FORBIDDEN(HttpStatus.FORBIDDEN, "forbidden", "You can't do that",
            "Your account doesn't have access to this."),
    NOT_FOUND(HttpStatus.NOT_FOUND, "not_found", "Not found",
            "There's nothing at this address."),
    METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED, "method_not_allowed", "Not allowed here",
            "This address doesn't accept that kind of request."),
    CONFLICT(HttpStatus.CONFLICT, "conflict", "This changed somewhere else",
            "Reload to get the latest version, then try again."),
    UNSUPPORTED_MEDIA_TYPE(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "unsupported_media_type", "Send JSON",
            "Send the request body as application/json."),
    INVALID_LOGIN(HttpStatus.UNAUTHORIZED, "invalid_login", "Wrong email or password",
            "Check both and try again."),
    EMAIL_TAKEN(HttpStatus.CONFLICT, "email_taken", "This email already has an account",
            "Log in instead, or reset your password if you've forgotten it."),
    INVALID_CODE(HttpStatus.BAD_REQUEST, "invalid_code", "That code didn't work",
            "Check the code, or ask for a new one. Codes last 15 minutes."),
    BALANCE_NOT_ZERO(HttpStatus.CONFLICT, "balance_not_zero", "This account still has money in it",
            "Move what's left to another account first, then archive it."),
    CANNOT_ARCHIVE(HttpStatus.CONFLICT, "cannot_archive", "The Cash account stays",
            "Quick add always needs somewhere to record cash. You can rename it."),
    CANNOT_ARCHIVE_CATEGORY(HttpStatus.CONFLICT, "cannot_archive", "The Other category stays",
            "Quick add always needs somewhere to go. You can rename it."),
    CATEGORY_NAME_TAKEN(HttpStatus.CONFLICT, "name_taken", "You already have a category with this name",
            "Rename the other category first, then try again."),
    NAME_TAKEN(HttpStatus.CONFLICT, "name_taken", "You already have an account with this name",
            "Rename the other account first, then try again."),
    TRANSACTION_DELETED(HttpStatus.GONE, "transaction_deleted", "This was deleted",
            "It was deleted on another device or earlier. Nothing more to do."),
    TOO_MANY_REQUESTS(HttpStatus.TOO_MANY_REQUESTS, "too_many_requests", "Too many tries",
            "Please wait a little, then try again."),
    INTERNAL(HttpStatus.INTERNAL_SERVER_ERROR, "internal", "Something went wrong on our side",
            "Please try again. If it keeps happening, quote the request ID.");

    private final HttpStatus status;
    private final String code;
    private final String title;
    private final String detail;

    ApiProblem(HttpStatus status, String code, String title, String detail) {
        this.status = status;
        this.code = code;
        this.title = title;
        this.detail = detail;
    }

    public HttpStatus status() { return status; }
    public String code() { return code; }
    public String title() { return title; }
    public String detail() { return detail; }
}
