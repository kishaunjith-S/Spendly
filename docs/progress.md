# Spendly progress

Last updated: 1 January 2027

| | |
|---|---|
| Current phase | 8. Budgets, insights, export and production |
| Status | Phase 7 merged ([pull request 10](https://github.com/kishaunjith-S/Spendly/pull/10)). Phase 8 is split into 8a budgets, 8b insights and export, and 8c production with daily backups. 8a [design](superpowers/specs/2027-01-01-phase-8a-budgets-design.md) approved on 1 January 2027 and built on branch `phase-8a-budgets` |
| Next task | The 8a pull request, then 8b (insights and CSV export) after the owner approves. 8c needs the owner to sign up for hosting |

## Completed

- **Phase 1, planning:** research, first-release scope, money rules, architecture, brand direction and roadmap. The [design](superpowers/specs/2026-12-26-spendly-phase-1-design.md) was approved on 26 December 2026.
- **Phase 2, design system**, approved and merged on 26 December 2026 ([pull request 1](https://github.com/kishaunjith-S/Spendly/pull/1)):
  - Shared colours, spacing, text sizes and rupee formatting in `design/src`, with 42 tests, including contrast for every text pair.
  - The app icon, in navy.
  - A component kit for the web.
  - Screens for sign-in and setup, managing money, empty, offline and error states, the web app (clickable, with tested sample data) and the landing page.
  - The [design system guide](design-system.md) and the README.

- **Phase 3, backend foundation**, built and merged on 26 December 2026. The [design](superpowers/specs/2026-12-26-phase-3-backend-foundation-design.md) was approved that day; the owner asked for it to be built without reviewing the [plan](superpowers/plans/2026-12-26-phase-3-backend-foundation.md) first.
  - A Spring Boot 4.2 backend in `backend/`, with PostgreSQL and the first database change (the `citext` extension, for emails in Phase 5).
  - `GET /api/v1/health` answers UP, or 503 DOWN when the database is unreachable.
  - Everything else is refused with 401 until login arrives in Phase 5.
  - One error format for every failure, with a request ID that is also in the logs.
  - Amounts are sent as JSON text, such as `"250.00"`.
  - API documentation at `/api/docs`, off unless `API_DOCS_ENABLED` is true.
  - Only listed websites may call the API (CORS).
  - Docker setup for local use, and CI on GitHub that runs both test suites and checks the backend starts within 512 MB.
  - 32 backend tests, against a real PostgreSQL started by Testcontainers.

- **Phase 4, mobile foundation**, built, checked on the owner's phone and merged on 26 December 2026 from the approved [design](superpowers/specs/2026-12-26-phase-4-mobile-foundation-design.md):
  - An Expo SDK 58 app in `mobile/`, run in Expo Go, with Home, History, Add, Budgets and Insights tabs and a Settings page.
  - Colours, spacing, text sizes and rupee formatting imported from `@spendly/design`, with Figtree and light and dark following the phone.
  - A backend client that turns every failure into one shape, sends request IDs, and finds the computer's address on its own.
  - Settings shows whether the backend is reachable, with Try again.
  - A quick-add keypad preview that formats amounts as typed but saves nothing.
  - `BACKEND_BIND` opens the local backend to the Wi-Fi only when the owner sets it.
  - 29 app tests, plus a CI job that runs them and Expo's version checks.

## Phase 5a so far (sign-in and profile)

From the approved [design](superpowers/specs/2026-12-26-phase-5-sign-in-and-accounts-design.md):

- Create an account, log in, log out, and stay logged in after the app is closed. The phone keeps its login token in the Android Keystore through SecureStore; the 15-minute access token is kept only in memory.
- Login tokens rotate on every use. If an old one is used again, every login from that sign-in ends, since the token may have been stolen.
- 6-digit email codes to confirm the email and reset a forgotten password. They're stored only as hashes, last 15 minutes, work once, and stop after 5 wrong tries.
- Settings: edit name and time zone, change password (which logs out other devices), log out, and delete the account with the password.
- Limits: 10 logins a minute, 5 registrations an hour, and 3 codes per 15 minutes. Over the limit gets 429 with `Retry-After`.
- Mailpit catches every local email at http://localhost:8025.
- Checked on the owner's phone (26 December 2026): created an account, confirmed the email with the code from Mailpit, and was still logged in after fully closing and reopening Expo Go.
- 67 backend tests and 57 app tests. Expo's 20 checks pass, and the Android bundle builds.

## Phase 5b so far (accounts and starting balances)

- Registering creates a Cash account at ₹0 from today. It can be renamed but not archived, so quick add always has somewhere to record cash.
- After registering, "What do you have today?" asks for money in the bank and in cash, both optional. A bank amount creates a "Bank account"; a cash amount sets the Cash account's starting balance.
- Six account types: savings, current, cash, credit card, digital wallet and other. A card asks "How much do you owe today?" and stores it as negative.
- Each account has a starting balance and a starting date, which can't be in the future (a day's allowance).
- Accounts screen, opened from the balance on Home: every account with its balance, the total after card dues, and archived accounts apart.
- Edit an account, archive it once its balance is zero, and restore it. The screen says why archiving isn't possible yet.
- Someone else's account is "not found" everywhere, the same as one that doesn't exist.
- Totals are added up on the server in exact decimals; the app only shows them.
- 81 backend tests and 93 app tests.

## What Phase 5 shows so far

- A wrong email and a wrong password give the same answer and take the same time, so nobody can find out who has an account. Reset requests always answer 202 for the same reason.
- Emails go out only after the database change is saved, so a failed save never sends a code that doesn't work.
- Tests read codes from a recorder instead of a real inbox. The tests share one address, so they raise the limits; one test class checks the real ones.
- Expo Router 58 has protected screens (`Stack.Protected`), so logged-out people can't reach logged-in screens, even through a link.

## What Phase 4 shows

- One React copy only: two copies break React Native apps, so the workspace pins React 19.3.0, the version SDK 58 expects.
- Expo Router keeps navigation state between tests in a file, so navigation is tested as one journey.
- React Native Testing Library 14 made presses asynchronous: every `fireEvent` is awaited.
- Expo's own notes say not to trust remembered APIs; this version moved tabs to `expo-router/js-tabs`, which was checked in the installed package.

## What Phase 3 shows

- Tests talk to the real backend over HTTP, with a real database, so they check what the apps will see.
- The backend refuses to start without database credentials and names the missing setting. Without that check, Spring would fail later with a confusing connection error.
- Errors never reveal internal details. The real cause goes to the log under the same request ID the caller sees.
- Checked locally: the backend uses about 350 MiB when idle under a 512 MiB limit.

## What Phase 2 shows

- A colour is changed in one place, `design/src/colors.js`. Tests check its contrast, the build turns it into CSS for the web, and the phone app will import the same file.
- Names describe purpose (`alert`, `textMuted`), so dark mode only swaps values.
- Checking at 360 pixels and 200% text finds problems screenshots miss: overlapping amounts, a heading running off screen, chart labels too wide.
- Amounts stay as text or whole paise, never floating point.

## Key decisions

- Spendly's main strength is the fastest expense logging.
- New entries use an offline queue on the phone. All balance rules live in the backend.
- Balance = dated opening balance + entries from that date onwards. Transfers are never spending.
- Brand direction is Tide, in navy and mint.
- The app icon is the mint S on a navy tile. The name beside it is live text until a wordmark file is made.
- The demo uses temporary guest accounts on the real backend.
- Spring Boot 4.2 replaces 3.5, which no longer gets free fixes.
- Build first, host later (owner, 26 December 2026). Phase 3 runs locally in Docker; hosting is chosen before testers join, by Phase 8 at the latest. Only free hosting will be considered.
- Mobile is built before the web app.
- Phase 4 runs the app in Expo Go; a development build comes before testers (owner, 26 December 2026).
- The design named V3 for accounts, but 5a used V3 for codes, so accounts are V4 (26 December 2026).
- Archiving the Cash account answers `cannot_archive`, and restoring over a name in use answers `name_taken`: two error codes the design didn't list (26 December 2026).
- Quick add uses the phone's own number keyboard, not a keypad drawn by Spendly (owner, 26 December 2026). Phase 6 must keep the categories and Save visible above the keyboard.
- The app's screens follow the Phase 2 mockups (owner: "Doesn't match mockups", 30 December 2026). Screens draw their own back chevron and title instead of a top bar, main actions sit at the foot of the screen, and the shared pieces (buttons, list rows, banners, chips, empty states, category tiles) copy design/kit/kit.css. Where the app differs from a mockup, it's because of a later decision: password reset uses a 6-digit code (Phase 5), Add an account keeps the Starting from date, Edit account keeps the Type choices, and rows for unbuilt features (categories, export, privacy policy, help) wait for their phases. The Accounts list has no phone mockup, so it's built from the kit's parts.
- A web preview (`npm run web -w mobile`, or press w in Expo) is for checking screens against the mockups during development only. On web the login is kept in memory, so a reload logs out.
- Password reset and email confirmation use a 6-digit code typed into the app, not a link (owner, 26 December 2026).
- The phone reaches the local backend over Wi-Fi, opened only by `BACKEND_BIND=0.0.0.0` (26 December 2026).
- From 26 December 2026, the mentor writes all the code and explains it. The owner reviews and approves designs.

## API contracts

| Address | Who | Answer |
|---|---|---|
| `GET /api/v1/health` | Anyone | 200 `{"status":"UP"}`, or 503 `{"status":"DOWN"}` |
| `GET /api/docs` | Anyone, only when `API_DOCS_ENABLED` is true | The API documentation |
| `POST /api/v1/auth/register` `{name, email, password}` | Anyone | 201 tokens and profile; 409 `email_taken`; also emails a code |
| `POST /api/v1/auth/login` `{email, password}` | Anyone | 200 tokens and profile; 401 `invalid_login` |
| `POST /api/v1/auth/refresh` `{refreshToken}` | Anyone with a login token | 200 new tokens; 401 if used, expired or unknown |
| `POST /api/v1/auth/logout` `{refreshToken}` | Anyone | 204, always |
| `POST /api/v1/auth/password-reset/request` `{email}` | Anyone | 202, always |
| `POST /api/v1/auth/password-reset/confirm` `{email, code, newPassword}` | Anyone | 204, and ends every login; 400 `invalid_code` |
| `GET` / `PATCH /api/v1/me` `{name?, timeZone?}` | Logged in | The profile |
| `POST /api/v1/me/email-verification/request` and `/confirm` `{code}` | Logged in | 204; 400 `invalid_code` |
| `POST /api/v1/me/password` `{currentPassword, newPassword}` | Logged in | 200 new tokens; other logins end |
| `DELETE /api/v1/me` `{password}` | Logged in | 204; everything is deleted |
| `GET /api/v1/accounts` (`?includeArchived=true`) | Logged in | `{accounts, total, cardDues}`; the totals count open accounts only |
| `POST /api/v1/accounts` `{name, type, openingBalance, openingDate}` | Logged in | 201 the account |
| `GET` / `PUT /api/v1/accounts/{id}` (PUT adds `version`) | Owner only | The account; 409 `conflict` if the version is old; 404 for anyone else |
| `POST /api/v1/accounts/{id}/archive` and `/restore` | Owner only | The account; 409 `balance_not_zero`, `cannot_archive` (the Cash account) or `name_taken` |
| Anything else | Nobody yet | 401 problem, code `unauthenticated` |

An account is `{id, name, type, currency, openingBalance, openingDate, balance, archived, defaultCash, canArchive, version}`, with amounts as text such as `"18500.00"` and dates as `"2026-12-01"`.

Logged-in requests send `Authorization: Bearer <accessToken>`. Tokens are `{accessToken, refreshToken, expiresIn}`; `expiresIn` is 900 seconds. Limits answer 429 `too_many_requests` with `Retry-After`.

Errors are `application/problem+json` with `code`, `title`, `status`, `detail`, `instance` and `requestId`. Validation errors add `errors: [{field, message}]`. The full list is in section 7.4 of the Phase 3 design.

## Open questions

- The owner approved Phase 2 without doing the plan's separate review steps (as a new user, finding dead ends, and comparing with a fintech site). They can still do them before launch.

- Is the name Spendly free to use? Trademarks and store names are unchecked.
- Which free hosting? To be decided by Phase 8. Research from 26 December 2026, to recheck then, since free tiers change often:
  - **Google Cloud Run** (backend): runs in Mumbai or Singapore and sleeps when unused. Its free monthly allowance (180,000 vCPU-seconds, 360,000 GiB-seconds, 2 million requests) is plenty for a personal app. It wakes in seconds rather than a minute, but needs a billing account with a card, so set a budget alert.
  - **Render** (backend): free in Singapore, with 512 MB of memory and 0.1 CPU. It sleeps after 15 minutes, takes about a minute to wake, and Java may start slowly on so little CPU. No Indian region.
  - **Neon** (database): free Postgres in Singapore, with 1 GB of storage per project. It sleeps after 5 minutes unused and wakes in about a second. No Mumbai region found.
  - **Supabase** (database): free with 500 MB, but projects pause after a week of inactivity.
  - **Oracle Cloud Always Free:** an always-on server, but idle servers can be reclaimed, and we'd have to run updates, backups and HTTPS ourselves.
  - Ruled out as not free: Fly.io, Railway (after its trial), DigitalOcean, and Koyeb (reports say its free plan closed to new users).
  - The front-runners are Cloud Run or Render with Neon. Free plans usually lack the daily backups Phase 8 needs, so that phase must check this again.

## Phase 6a (categories, quick add, History, edit and delete)

From the approved [design](superpowers/specs/2026-12-30-phase-6-transactions-design.md) and [plan](superpowers/plans/2026-12-30-phase-6a-transactions.md):

- 22 starting categories (15 for spending, 7 for income), copied for every person, including people who signed up before Phase 6.
- Expenses and income are saved with signed entries on their account, so balances now move. Each balance is still worked out from the starting balance and its entries, never stored.
- The phone makes each transaction's ID, so sending the same one twice saves it once. A repeat of a deleted one gets 410, and someone else's ID gets 409.
- Amounts must be sent as text, such as `"250.00"`. A JSON number is refused.
- Quick add: type an amount, tap a category, and it's saved, with Undo. The first 7 tiles are the categories used most in the last 90 days. More adds merchant, description, how it was paid, date and time, and notes. It remembers the last account used on that phone.
- History groups entries by day, with each day's spending, and loads 50 at a time.
- Tapping an entry opens Edit, where anything can be changed or the entry deleted (after a confirm). If it changed on another device first, the newest version is loaded instead of being overwritten.
- If an edit or delete makes an archived account's balance non-zero, that account reopens and the app says so. An entry dated before an account's starting balance doesn't change today's balance, and Edit explains this.
- 121 backend tests, 140 app tests and 42 design tests; Expo's 20 checks pass.
- Trying again after quick add got no answer reuses the same ID, so a slow connection can't record an expense twice. A double tap saves once, and a failed Undo says so.

## Phase 6b so far (transfers, search, filters and sorting, categories)

- Move money between your own accounts, and Pay card bill from a credit card's screen. Each shows both balances before and after, and neither ever counts as spending or income. A transfer is one transaction with two entries that add up to zero.
- Transfers show in History as "Savings → Cash", and can be edited or deleted like anything else. A transfer stays a transfer.
- History has a search box (merchant, description, notes, or an exact amount such as ₹1,250.50) and a Filters screen: dates, type, categories, account, amount range and sort. The button says how many results to expect. Sorted by amount, History is one flat list with dates on the rows.
- When nothing matches, History says so and offers "Search all dates" or "Clear filters".
- Categories, from Settings: add your own with 24 ready-made icons and 6 colours, rename, change the icon or colour, archive and restore. Past expenses keep an archived category. The two Other categories can't be archived.
- 152 backend tests, 184 app tests and 42 design tests; Expo's 20 checks pass.

## Phase 6c (saving while offline), merged

- Quick add always saves into a queue on the phone first (SQLite), so it works the same with no connection and uploads later, exactly once: the server recognises an ID it has already saved.
- Uploads go one at a time, oldest first, on app open, after each save, when the connection returns and when the app comes back to the front. After a network or server error they wait 2 seconds, then 4, 8 and so on, up to 5 minutes.
- A waiting entry can be edited or undone offline. If it may already have reached the server, the change is queued after it instead. An edit that clashes with the server's copy is never dropped: if the server already has it, it's done; if not, it needs attention.
- History shows waiting entries ("Waiting to sync"), and they're already in balances, the total and each day's spending, following the starting-balance date rule. Offline, a banner says how many are waiting.
- If the server refuses an entry, History says "Needs attention. Tap to fix", and "Fix this expense" lets you change the amount and category, or delete it. One the person already deleted elsewhere is dropped quietly.
- Accounts, categories and the latest page of History are kept on the phone for viewing offline. Logging out clears them, but never the queue.
- Logging out with entries waiting asks first: "Sync now" or "Log out anyway", which keeps them for the next login on that phone. Someone else logging in on the phone never sees them.
- Moving money, and changing entries already on the server, still need a connection, as planned.
- After the whole-branch review: logging out stops every upload for that person, so nothing of theirs can go out with the next person's login; uploads start at once when the connection returns or the app opens; a double-tapped Undo, or deleting an entry whose edit was refused, leaves nothing stuck; "Fix this expense" has Edit all details; and edits can't slip in while a row is being sent.
- 152 backend tests (no backend changes), 234 app tests and 42 design tests; Expo's 20 checks pass.

## Phase 7 (Home), merged

- Home now matches the mockups: the total balance on navy, a month picker (never past this month, never before the first entry; tapping the month returns to this month) and "Spent ₹X" for the month.
- "Where it went" shows the month's top five spending categories as bars, with "See all categories". Tapping one opens History filtered to that category and month. "Recent" shows the month's five newest, with "See all".
- Waiting entries are already in Spent, the categories and Recent, and Home's months are kept for viewing offline.
- A new `GET /api/v1/transactions/summary?month=2026-12` gives the month's spending, income, spending per category and the first month with any entry. Transfers and deleted entries never count.
- The budget bar and "Set budget" come with budgets in Phase 8, as the owner chose.
- 158 backend tests, 249 app tests and 42 design tests; Expo's 20 checks pass. Every figure in the Home tests is worked out by hand in their comments.

## Phase 8a so far (budgets)

- One overall monthly budget and one per expense category, each carrying on from a chosen month until changed. Earlier months keep theirs; Remove stops a budget from a month on. A new `budgets` table and `GET`/`PUT /api/v1/budgets`.
- Budgets tab: what's left ("₹13,520 left of ₹35,000"), about how much a day until the month ends (rounded half up to whole rupees), or the amount over; each category budget against its spending; past months with their own budgets; "Decide what’s enough" when there are none.
- Set a budget uses last month's spending as a guide, and starts this month or up to 11 months ahead.
- Home shows the mockup's pace bar (spent of the budget, a marker for the month so far, what's left or over), or "Set a monthly budget to see what’s left to spend." The categories list says "₹8,000 budget".
- Waiting entries already count against budgets. Setting a budget needs a connection.
- 164 backend tests, 263 app tests and 42 design tests; Expo's 20 checks pass.

## Technical debt and bugs

- From the 6c review, left for later: a confirmed row and the version it passes on are two writes, not one; the Edit screen doesn't fall back to the online path if the queue emptied meanwhile; deleting the account leaves that person's queued rows on the phone; balances reload once per uploaded entry instead of once per batch; someone upgrading while logged in has no stored user ID until the first open with a connection.
- Rate limits are counted in memory, so they reset when the backend restarts and won't be shared if a second server is ever added.
- Local email goes to Mailpit only. A real email service has to be chosen with hosting, by Phase 8.
- The app still uses Expo's template icon and splash images. A Spendly icon comes with the development build.
- The owner confirmed "Connected to Spendly" on their phone in Expo Go (26 December 2026). Dark mode and the largest text size haven't been checked on the phone yet.
- A PostgreSQL installed directly on the owner's computer uses port 5432, so the local `.env` puts the Docker database on 5433.
- The Dockerfile skips tests, because they need Docker. CI runs them before the image is checked.
- The kit page shows the original components but not the newer ones (picker, list row, choices, balance panel); they're shown in the screens instead.
- The logo has no wordmark file, because the Figtree font file hasn't been downloaded.

## Viewing the design pages

1. `npm run build -w design`
2. `python -m http.server 4173 --bind 127.0.0.1 --directory design`
3. Open `http://localhost:4173/kit/`, or `onboarding.html`, `manage.html`, `states.html`, `web-app.html` and `landing.html` under `http://localhost:4173/screens/`
