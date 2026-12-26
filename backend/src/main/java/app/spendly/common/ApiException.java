package app.spendly.common;

/** Thrown by services to answer with one of the standard problems, such as email_taken. */
public class ApiException extends RuntimeException {

    private final ApiProblem problem;

    public ApiException(ApiProblem problem) {
        super(problem.code(), null, false, false); // no stack trace: this is an expected answer, not a bug
        this.problem = problem;
    }

    public ApiProblem problem() {
        return problem;
    }
}
