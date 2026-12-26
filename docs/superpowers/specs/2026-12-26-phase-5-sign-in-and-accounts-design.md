# Spendly: Phase 5 design, sign-in and accounts

Status: approved by the owner on 26 December 2026
Date: 26 December 2026
Builds on: [Phase 1 design](2026-12-26-spendly-phase-1-design.md) (sections 4, 7, 8 and 9), [Phase 2 screens](../../../design/screens/), [Phase 3](2026-12-26-phase-3-backend-foundation-design.md) and [Phase 4](2026-12-26-phase-4-mobile-foundation-design.md) designs

## 1. Intent

Phase 5 gives every person their own private Spendly: they can register, log in, stay logged in, reset a forgotten password, edit their profile, delete everything, and set up the bank, cash and card accounts that Phase 6 will record money against.

**Done when** (Phase 1 roadmap): isolation tests prove a second user can't reach the first user's data, and login survives closing and reopening the app on the owner's phone.

## 2. Goals

- Register with name, email and password only, then optionally enter starting balances for a bank account and cash. The app is usable straight away; confirming the email can wait, with a reminder **(Phase 1 call)**.
- Stay logged in across app restarts for up to 30 days of inactivity.
- Reset a forgotten password and confirm an email with a **6-digit code typed into the app (owner)**.
- Edit name and time zone, change password, log out, and delete the account permanently.
- Add, edit and archive accounts of six types, each with a dated opening balance.
- Every endpoint that reads user data has a test proving a second user can't reach it.

## 3. Not in this phase

- Transactions, categories, transfers and the offline queue (Phase 6). Categories are created in Phase 6, so the default list is copied then, including for users who registered in Phase 5.
- Changing the email address **(call)**. It needs a confirmation step for the new address and is rare. It goes to "Next update" unless the owner wants it now.
- The web app, its cookie-based login and the public account deletion page (Phase 9). Google Play needs that page before release.
- Guest demo users (Phase 10). Their columns are added then.
- A real email service. **Emails go to Mailpit, a local inbox in Docker, while building (call)**. A free provider is chosen with hosting, by Phase 8.
- Biometric lock (Next update, Phase 1).

### What would make this a failure

- Any way for one user to see or change another user's data.
- A message that reveals whether an email is registered.
- A password, token or code in a log, an error or the app's normal storage.
- Being logged out at random, or losing the login when the app restarts.

## 4. Approaches considered

### Reset and confirmation

1. **6-digit code. Chosen (owner).** Works in Expo Go and later on the web, with no website or app-link setup.
2. Email link. Familiar, but in Expo Go a link can't open the app; it needs a web page or a development build first.

### Tokens

1. **Short access token plus a rotating refresh token (Phase 1, section 9).** Access tokens last 15 minutes, so a leaked one expires quickly. Refresh tokens last 30 days, change on every use, and are stored hashed; reusing an old one ends that login.
2. One long-lived token. Simpler, but can't be revoked and stays dangerous if leaked.
3. Server sessions with cookies. Natural for the web, awkward for a phone app.

Access tokens are signed JWTs checked by Spring Security's resource server support, with an HMAC key from `JWT_SECRET` **(call)**. One server needs no public key setup. Refresh tokens are random strings, not JWTs, so the database decides whether they're still valid.

### Order of work

1. **Two pull requests (call):** 5a sign-in and profile, then 5b accounts and starting balances. Each is small enough to review properly.
2. One pull request for everything. Faster to merge, harder to review.

## 5. Backend

Package `app.spendly`, one module per feature (Phase 1, section 6): `user` (registration, login, tokens, codes, profile) and `account`. A module calls another module's service, never its repository.

### Settings

| Variable | Default | Notes |
|---|---|---|
| `JWT_SECRET` | none | At least 32 bytes. Startup fails without it, like the database password. `.env.example` explains how to generate one |
| `MAIL_HOST`, `MAIL_PORT` | `localhost`, `1025` | Mailpit locally |
| `MAIL_FROM` | `Spendly <no-reply@spendly.local>` | Changed when a real provider is chosen |

### Database (Flyway V2 for users, V3 for accounts)

| Table | Columns | Rules |
|---|---|---|
| `users` | id, email (citext), password_hash, name, time_zone, email_verified_at, created_at, updated_at | Email unique ignoring case. Time zone defaults to `Asia/Kolkata` |
| `refresh_tokens` | id, user_id, family_id, token_hash, expires_at, used_at, revoked_at, created_at | Hash only (SHA-256). A family is one login on one device |
| `one_time_codes` | id, user_id, purpose (`verify_email`, `reset_password`), code_hash, expires_at, attempts, used_at, created_at | 15 minutes. Single use. 5 wrong tries ends the code. A new code replaces the old one |
| `accounts` | id, user_id, name, type, currency, opening_balance NUMERIC(19,2), opening_date, archived_at, version, created_at, updated_at | Unique (user_id, id) so Phase 6 entries can reference both. Currency is `INR` only. Deleting a user deletes their rows |

UUIDs throughout. Times are stored in UTC.

### Endpoints

All under `/api/v1`. Errors use the Phase 3 format. Money is text.

| Method and path | Who | Does |
|---|---|---|
| `POST /auth/register` | Anyone | `{name, email, password}`. Creates the user and a Cash account opening today with ₹0, sends a confirmation code, returns tokens and the user. An email already in use gets 409 `email_taken` **(call: registration must say so, or the person can't fix it; login and reset still never reveal it)** |
| `POST /auth/login` | Anyone | `{email, password}`. Wrong email or password give the same 401 `invalid_login` |
| `POST /auth/refresh` | Anyone with a refresh token | Returns a new access and refresh token. Reusing an old refresh token revokes its whole family: 401 |
| `POST /auth/logout` | Anyone with a refresh token | Revokes that family. Always 204 |
| `POST /auth/password-reset/request` | Anyone | `{email}`. Always 202, whether or not the email exists |
| `POST /auth/password-reset/confirm` | Anyone | `{email, code, newPassword}`. Sets the password and ends every login. Any failure gives the same 400 `invalid_code` |
| `POST /me/email-verification/request` | Logged in | Sends a new code. 204 |
| `POST /me/email-verification/confirm` | Logged in | `{code}`. 204, or 400 `invalid_code` |
| `GET /me`, `PATCH /me` | Logged in | Profile: name, email, time zone, whether the email is confirmed. PATCH changes name and time zone |
| `POST /me/password` | Logged in | `{currentPassword, newPassword}`. Ends other logins |
| `DELETE /me` | Logged in | `{password}`. Deletes the user and everything they own. 204 |
| `GET /accounts` | Logged in | The user's accounts, archived ones only with `?includeArchived=true` |
| `POST /accounts` | Logged in | `{name, type, openingBalance, openingDate}` |
| `GET /accounts/{id}` | Logged in | One account, with its balance |
| `PUT /accounts/{id}` | Logged in | Name, type, opening balance and date, plus `version`. A stale version gets 409 |
| `POST /accounts/{id}/archive`, `/restore` | Logged in | Archive only when the balance is zero, otherwise 409 `balance_not_zero` |

The user always comes from the access token; no request carries a user ID. Another user's account returns 404, the same as one that doesn't exist (Phase 1, section 6).

### Rules

- **Passwords:** 8 to 128 characters, no rules about symbols or capitals, and not one of a short built-in list of the most common passwords **(call, following current NIST guidance)**. BCrypt through Spring Security.
- **Emails:** trimmed and compared ignoring case.
- **Names:** 1 to 60 characters. Account names 1 to 40, unique per user among unarchived accounts, ignoring case.
- **Account types:** `cash`, `savings`, `current`, `credit_card`, `wallet`, `other`.
- **Opening balance:** may be negative. A credit card asks "How much do you owe?" and stores it as negative (Phase 1, section 7). The opening date can't be in the future, judged in the user's time zone with a day's allowance.
- **Balance:** opening balance plus entries from the opening date onwards. Phase 5 has no entries, so it equals the opening balance, but it's calculated by the account service so Phase 6 only adds entries.
- **The Cash account** created at registration can be renamed but not archived **(call)**, so quick add always has somewhere to record money.
- **Codes:** 6 digits from `SecureRandom`, stored hashed, emailed in plain text. The email says what the code is for and that Spendly never asks for it by phone.
- **Rate limits (call):** in memory, per network address and per email: login 10 a minute, registration 5 an hour, code requests 3 per 15 minutes, code attempts 5 per code. Over the limit gives 429 `too_many_requests` with `Retry-After`. In memory is enough for one server; a shared store is needed only if a second server is ever added.
- **Logs:** never passwords, tokens, codes or email addresses. The existing request log already records only method, path, status and time.

### New error codes

Added to the Phase 3 list: `invalid_login` (401), `email_taken` (409), `invalid_code` (400), `balance_not_zero` (409), `too_many_requests` (429), and `weak_password` as a validation field error. Each has a plain title in the Phase 3 voice.

## 6. Phone app

### Staying logged in

- The refresh token lives in **SecureStore** (Android Keystore); the access token only in memory.
- On launch the app reads the refresh token and asks for a new access token. If that works, it opens Home. If there's no token or it's rejected, it opens Welcome. With no connection, it keeps the person logged in and retries; it never logs out because of the network.
- When a request gets 401, the client refreshes once and repeats the request. Several requests failing together share one refresh.
- Logging out deletes the stored token and asks the server to revoke it.

### Screens

From the Phase 2 mockups in `design/screens/onboarding.html` and `manage.html`:

- **Welcome**, **Create account**, **Starting balances** (bank and cash, both optional), **Ready to use**.
- **Log in**, with "Wrong email or password" that never says which.
- **Forgot password** (email only), then **Enter code and new password**. It says the same thing whether or not the account exists. The mockup's "Check your email" screen gains the code box.
- **Confirm your email**: a calm banner on Home until confirmed, opening a code screen with "Send a new code".
- **Accounts**: opened from the balance on Home, listing accounts with balances and an "after card dues" total. **Add an account** and **Edit an account**, which explains why archiving isn't possible while the balance isn't zero.
- **Settings**: name, time zone, change password, log out, and **Delete account**, which asks for the password and says plainly what goes.

The app's router keeps two groups: screens for logged-out people and screens for logged-in people. Opening a logged-in screen without a login redirects to Welcome.

## 7. Testing

Backend, against real PostgreSQL, written test first:

- **Isolation:** for every account endpoint, user B gets 404 for user A's account, and lists never include it. `/me` returns only the caller.
- **Tokens:** an expired or tampered access token gets 401; refresh rotates; reusing an old refresh token revokes the family; logout and password changes end logins.
- **Codes:** wrong, expired, reused and sixth-attempt codes fail with the same error; a new code replaces the old one; reset gives the same answer for an unknown email.
- **Rate limits:** the 11th login in a minute gets 429.
- **Accounts:** validation, the opening date rule, card amounts stored as negative, version conflicts, archive only at zero, and the Cash account can't be archived.
- **Delete:** removes the user, tokens, codes and accounts; the old tokens stop working.
- **Logs:** a registration and login leave no password, token, code or email in the captured output.
- **Startup:** fails clearly without `JWT_SECRET`.

Phone app (`jest-expo`, SecureStore mocked):

- A stored refresh token logs the person straight in after a restart; a rejected one opens Welcome; no network keeps them logged in.
- A 401 triggers one shared refresh, then the request is repeated.
- Each screen's validation and error wording, and that logging out clears the stored token.

**Manual check on the owner's phone:** register, read the code in Mailpit on the computer, confirm the email, add a card account, close Expo Go completely, reopen it, and still be logged in.

## 8. Local setup changes

- `compose.yaml` gains **Mailpit**: mail on port 1025 for the backend and its inbox page at `http://localhost:8025`, both on this computer only.
- `.env.example` gains `JWT_SECRET` (with the command to generate one) and the mail settings.

## 9. Left to the builder

Class and component structure, exact screen wording in the Phase 2 voice, the common-password list's source and size (a few thousand entries, committed), and test file layout.
