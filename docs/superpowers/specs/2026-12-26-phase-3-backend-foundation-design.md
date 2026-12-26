# Spendly Phase 3: backend foundation

Date: 26 December 2026
Status: draft, for the owner's approval
Builds on: [Phase 1 design](2026-12-26-spendly-phase-1-design.md), sections 6 (architecture), 8 (database) and 9 (security)

## 1. Intent

Phase 3 creates the empty but solid base that every later feature sits on. When it's done, the backend starts on any computer with one command, refuses anything it doesn't yet allow, answers errors in one consistent format, documents its own API, and is tested automatically on GitHub for every push.

It adds no features a person would use yet. Sign-up and login are Phase 5; accounts and transactions are Phases 5 and 6.

## 2. Decisions so far

- **Build first, host later (owner, 26 December 2026).** Phase 3 runs locally only. Hosting is chosen before testers join, by Phase 8 at the latest. This replaces the roadmap's "health check responds from a public HTTPS address" with the definition of done in section 9.
- **Free hosting only, when the time comes (owner).** The research is saved in [progress.md](../../progress.md).
- **No lock-in (call).** Because the host isn't known, the backend is a standard Docker image configured only through environment variables, so any host that runs containers can run it.
- **Low memory (call).** Free servers often have 512 MB of memory. The backend must start and pass its health check with the container limited to 512 MB.

## 3. Goals

1. A Spring Boot 4.2 backend in `backend/`, on Java 21 and Maven.
2. PostgreSQL 19 locally through Docker Compose, with Flyway applying migrations at startup.
3. A health check that reports whether the database is reachable.
4. One error format, `application/problem+json`, for every error, including validation errors, unknown addresses, wrong methods, refused requests and unexpected failures.
5. Spring Security switched on from the start: everything is refused unless it's explicitly allowed.
6. Amounts in JSON are always text, such as `"250.00"`, never numbers.
7. API documentation generated from the code.
8. Automated tests on real PostgreSQL, run by GitHub Actions on every push and pull request, together with the existing design tests.
9. A README section explaining how to run it.

## 4. Non-goals

- Users, sign-up, login, tokens or any business tables (Phases 5 and 6).
- Deployment, a domain or HTTPS (later, see section 2).
- Email, rate limiting, the demo or monitoring services. Each comes with the feature that needs it.
- Empty folders for future modules. They're added when needed, as the Phase 1 design says.

## 5. Anti-goals

The phase fails, even if everything runs, if:

- a password, key or real connection string is committed;
- an error response shows a stack trace, SQL or internal class names;
- logs contain request bodies, amounts or personal details;
- anything only works on one host or one person's computer;
- an address is reachable without being deliberately allowed.

## 6. Approaches considered

**Hosting now or later.** Choosing hosting first (the original roadmap) finds server problems early, but commits to a host before we know the app's real memory and startup needs. Building first (chosen by the owner) keeps the choice open; the 512 MB limit and the Docker image reduce the risk of surprises later.

**Spring Security now or in Phase 5.** Adding it in Phase 5 keeps Phase 3 smaller, but every address would be open until then and the error format would have to be redone. Adding it now (call) means the "refused unless allowed" rule and its error responses are built and tested once.

**First migration.** An empty database with no migrations leaves Flyway untested. Creating the `users` table now would design it before Phase 5. The chosen middle way (call): migration V1 enables the `citext` extension, which the `users` table will need for emails that are unique regardless of capitals. It's tiny, real and testable.

## 7. Design

### 7.1 Repository layout

```
backend/                 Spring Boot project (Maven wrapper included)
  src/main/java/app/spendly/
    SpendlyApplication.java
    common/              error handling, JSON settings, request IDs
    config/              security, API docs
  src/main/resources/
    application.yml
    db/migration/        Flyway scripts
  src/test/java/app/spendly/
  Dockerfile
compose.yaml             PostgreSQL and the backend, for local use
.env.example             every setting, with harmless example values
.github/workflows/ci.yml
```

The Java package is `app.spendly` (call). It's only a name inside the code and claims no domain; the Android app ID is decided separately in Phase 4. Feature modules such as `user` and `account` arrive with their phases.

### 7.2 Configuration

All settings come from environment variables with safe local defaults, so nothing secret lives in the code:

| Variable | Purpose | Local default |
|---|---|---|
| `DATABASE_URL` | JDBC address | `jdbc:postgresql://localhost:5432/spendly` |
| `DATABASE_USER`, `DATABASE_PASSWORD` | Database login | Only in `.env`, which Git ignores; `.env.example` shows placeholders |
| `CORS_ALLOWED_ORIGINS` | Web addresses allowed to call the API | `http://localhost:5173` |
| `API_DOCS_ENABLED` | Turns the API documentation page on or off | `true` locally, `false` unless set |
| `PORT` | Port to listen on, as most hosts expect | `8080` |

The database user and password have no default anywhere in the code. If they're missing, the backend stops at startup with a clear message, rather than trying anything surprising.

### 7.3 Addresses in Phase 3

| Address | Who can use it | Answer |
|---|---|---|
| `GET /api/v1/health` | Anyone | `{"status":"UP"}`, or 503 with `{"status":"DOWN"}` if the database can't be reached. Nothing more is revealed |
| `GET /api/docs` and `/api/docs/openapi.json` | Anyone, only when `API_DOCS_ENABLED` is true | The interactive documentation. `/api/docs` forwards to the page, whose files sit under `/api/swagger-ui/` |
| Anything else | No one yet | 401 problem response, because no one can be logged in yet. From Phase 5, a logged-in request to an unknown address gets 404 |

The health check uses Spring Boot Actuator internally, mapped to `/api/v1/health` with all other Actuator endpoints switched off (call). That keeps every address under `/api/v1`, as the API rules require.

### 7.4 Errors

Every error is `application/problem+json`, the format Spring supports as standard:

```json
{
  "type": "about:blank",
  "code": "validation",
  "title": "Some fields need attention",
  "status": 400,
  "detail": "Check the highlighted fields and try again.",
  "instance": "/api/v1/...",
  "requestId": "7f3c…",
  "errors": [{ "field": "amount", "message": "Must be above 0" }]
}
```

| Situation | Status | Title |
|---|---|---|
| Invalid fields | 400 | Some fields need attention, with the `errors` list |
| Unreadable JSON | 400 | The request couldn't be read |
| Not logged in | 401 | Please log in |
| Not allowed | 403 | You can't do that |
| Unknown address, or someone else's record | 404 | Not found |
| Wrong method | 405 | Not allowed here |
| Saved over a newer version | 409 | This changed somewhere else (used from Phase 5) |
| Unsupported content type | 415 | Send JSON |
| Anything unexpected | 500 | Something went wrong on our side. Detail is generic; the real error goes only to the log, with the request ID |

`type` stays `about:blank` (Spring leaves the field out, which the standard defines as meaning the same), because Spendly owns no web address to point at yet; the apps decide what to do from `code` instead (call). Codes: `validation`, `unreadable`, `unauthenticated`, `forbidden`, `not_found`, `method_not_allowed`, `conflict`, `unsupported_media_type`, `internal`. Titles are calm and plain, as the brand voice asks; the apps may show their own wording.

### 7.5 Request IDs and logging

Each request gets an ID. If the caller sends a valid `X-Request-Id` (letters, digits and hyphens, up to 64 characters) it's reused; otherwise a new UUID is made. It's returned in the `X-Request-Id` header and in error responses, and added to every log line for that request. Logs record the method, path, status and duration only: never bodies, query strings, headers or amounts.

### 7.6 Security

- Stateless: no sessions or cookies yet.
- CSRF protection off, because there are no cookies to protect. Phase 5 revisits this when the web refresh cookie arrives.
- CORS allows only `CORS_ALLOWED_ORIGINS`.
- Unauthenticated requests get the 401 problem response, not a login page or a blank body.
- Response headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and caching switched off for API responses.

### 7.7 Money in JSON

A shared JSON setting writes every `BigDecimal` as text. A test proves `new BigDecimal("1250.50")` becomes `"1250.50"` and that a trailing zero such as `"250.00"` is kept. Reading amounts, and refusing JSON numbers for them, is part of the money work in Phase 6, where the first amount field appears.

### 7.8 Database

- PostgreSQL 19 in Docker, with its data in a named volume so it survives restarts.
- Flyway runs at startup. `V1__enable_citext.sql` enables `citext`.
- Hibernate never creates or changes tables (`ddl-auto: validate`). Only Flyway changes the schema.
- Spring's open-session-in-view is off, so database work stays inside the service layer.

### 7.9 Docker

- `backend/Dockerfile` builds in two stages: Maven and a JDK build the jar, then only a Java 21 runtime and the jar go into the final image.
- It runs as a non-root user.
- Java is told to use at most 75% of the container's memory.
- `compose.yaml` starts PostgreSQL and the backend; the backend waits until the database is ready. `docker compose up` is the one command.

### 7.10 Tests

| Test | Proves |
|---|---|
| Health, database up | 200 and `UP` |
| Health, database down | 503 and `DOWN`, without details |
| Flyway | V1 ran and `citext` exists |
| Unknown address | 401 before login exists, in problem format |
| Each error type in 7.4 | Status, `code`, title, `requestId`, no stack trace, using a controller that exists only in tests |
| Validation | The `errors` list names each field |
| 500 | Generic detail; the exception message isn't in the body |
| Request ID | Reused when valid, replaced when invalid or too long, present in the header |
| CORS | A preflight from an allowed origin gets the CORS headers; one from another origin gets 403 and no CORS headers |
| Security headers | Present on responses |
| Money JSON | Amounts are written as text with their decimals kept |
| API docs | Available when enabled, 401 when disabled |
| Memory | The Docker image starts and reports `UP` with a 512 MB limit (run in CI) |

Tests run against real PostgreSQL 19 through Testcontainers, so they need Docker. The suite must pass with `./mvnw verify`.

### 7.11 Automated checks on GitHub

`.github/workflows/ci.yml` runs on every push and pull request:

1. Design tests: `npm ci` and `npm test -w design`.
2. Backend tests: Java 21, `./mvnw verify`, with Maven downloads cached.
3. The Docker image builds and passes the 512 MB health check.

A pull request can't be merged while checks fail, once the owner turns on that rule in GitHub (call: suggested, not required).

## 8. Versions

Pinned when the project is created, using the latest stable releases on that day. As of 26 December 2026: Spring Boot 4.2.1, PostgreSQL 19, Java 21, Testcontainers 2.x (managed by Spring Boot), springdoc-openapi 3.x for Spring Boot 4.

## 9. Done when

- `docker compose up` starts the database and backend, and `GET /api/v1/health` answers `UP`.
- All tests in 7.10 pass locally and on GitHub.
- The API documentation page loads locally.
- A secret scan of the repository finds nothing.
- The owner has seen the backend running and understands how a request travels from address to response.

## 10. Left to the plan

Exact class names, test names and file contents; the order of tasks; how the database-down test stops the database; and the exact JSON library settings.
