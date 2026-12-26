package app.spendly.common;

/** A validation error found by a service rather than by annotations, such as a too-common password. */
public class FieldProblem extends RuntimeException {

    private final String field;

    public FieldProblem(String field, String message) {
        super(message, null, false, false);
        this.field = field;
    }

    public String field() {
        return field;
    }
}
