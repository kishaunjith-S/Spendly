# Phase 3 Backend Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A locked-down Spring Boot backend that starts with `docker compose up`, reports its health, answers every error in one format, and is tested on GitHub for every push.

**Architecture:** One Maven project in `backend/`, package `app.spendly`, with `common` (errors, JSON, request IDs) and `config` (security, API docs). PostgreSQL 19 with Flyway. Settings only from environment variables.

**Tech Stack:** Java 21, Spring Boot 4.2.1 (Jackson 3, Flyway 12 managed by Boot), springdoc-openapi 3.3.1, PostgreSQL 19, Testcontainers 2.0.5, Docker, GitHub Actions.

**Spec:** [docs/superpowers/specs/2026-12-26-phase-3-backend-foundation-design.md](../specs/2026-12-26-phase-3-backend-foundation-design.md)

The owner asked on 26 December 2026 to build without reviewing this plan first. It's kept as a record.

## Global Constraints

- Spring Boot 4 starter names: `spring-boot-starter-webmvc`, `-security`, `-validation`, `-data-jpa`, `-actuator`, `-flyway`; tests use `spring-boot-starter-webmvc-test`, `spring-boot-starter-security-test`, `spring-boot-testcontainers`, `org.testcontainers:testcontainers-postgresql`.
- Database user and password have no default anywhere in code.
- Every error is `application/problem+json` with `type` `about:blank`, a `code` from the design's list, a `title`, `status`, `detail`, `instance` and `requestId`.
- Logs: method, path, status, duration and request ID only.
- `ddl-auto: validate`, open-in-view off.
- The image must report `UP` with a 512 MB memory limit.

## Review Focus

1. A malformed `X-Request-Id` (spaces, 65+ characters, newline injection) must be replaced, never echoed. Tested in Task 2.
2. A 500 must never reveal the exception message. Tested in Task 2.
3. JSON with a wrong content type or broken syntax must give 415 / 400 problems, not Spring's default. Tested in Task 2.
4. Starting without database credentials must fail clearly at startup. Tested in Task 1.
5. A disallowed CORS origin must get no CORS headers. Tested in Task 3.

---

### Task 1: Project, database and health check

**Files:** `backend/pom.xml`, Maven wrapper, `SpendlyApplication.java`, `application.yml`, `db/migration/V1__enable_citext.sql`, `compose.yaml` (database only), `.env.example`, tests `PostgresTestBase.java`, `HealthTest.java`, `MigrationTest.java`, `StartupTest.java`.

- [ ] Write tests: `healthIsUpWithDatabase` (GET `/api/v1/health` → 200, body exactly `{"status":"UP"}`), `healthIsDownWithoutDatabase` (database stopped → 503, `{"status":"DOWN"}`), `citextExtensionIsEnabled`, `startupFailsWithoutDatabasePassword`.
- [ ] Run, expect failure (no project). Create project; map Actuator base path `/api/v1`, expose only `health`, details never.
- [ ] `./mvnw verify` passes. Commit `feat: add backend project with database and health check`.

### Task 2: Security, errors and request IDs

**Files:** `config/SecurityConfig.java`, `common/ProblemFactory.java`, `common/ApiExceptionHandler.java`, `common/ProblemAuthenticationEntryPoint.java`, `common/RequestIdFilter.java`; tests `ErrorFormatTest.java`, `RequestIdTest.java`, with a test-only `ProbeController`.

- [ ] Tests for every row of design 7.4 (status, `code`, title, `requestId`, no stack trace or exception text), 401 for unknown addresses, request ID reuse and replacement, and log lines without bodies.
- [ ] Implement, `./mvnw verify` passes. Commit `feat: lock down the API with one error format`.

### Task 3: Money JSON, API docs, CORS and headers

**Files:** `common/JsonConfig.java`, `config/ApiDocsConfig.java`, CORS in `SecurityConfig`; tests `MoneyJsonTest.java`, `ApiDocsTest.java`, `CorsAndHeadersTest.java`.

- [ ] Tests: `BigDecimal("1250.50")` → `"1250.50"`, `"250.00"` keeps zeros; docs 200 when enabled and 401 when disabled; CORS allowed/refused; `nosniff`, `no-referrer`, no-cache headers.
- [ ] Implement, `./mvnw verify` passes. Commit `feat: add money JSON, API docs and CORS`.

### Task 4: Docker, automated checks and documentation

**Files:** `backend/Dockerfile`, `backend/.dockerignore`, `compose.yaml` (add backend), `scripts/check-memory.sh`, `.github/workflows/ci.yml`, `README.md`, `docs/progress.md`.

- [ ] Build image; `docker compose up`; health `UP`; same with 512 MB limit via the script.
- [ ] CI: design tests, `./mvnw verify`, memory check. Push and confirm green.
- [ ] Update README and progress. Commit `docs: complete Phase 3 backend foundation`.
