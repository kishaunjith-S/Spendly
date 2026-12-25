# Spendly: Phase 1 design

**Know your money. Own your spending.**

Status: reviewed for gaps, awaiting owner approval, 26 December 2026.

This document covers the whole product at a high level. Each later phase gets its own short design before any code is written. Decisions are marked **(owner)** when the project owner made or approved them in conversation, and **(call)** when they are the author's proposal and open to correction.

## 1. Intent

Spendly is a personal finance app for people in India, meant to be opened every day. Mobile is the primary product. A web app and a public interactive demo use the same backend.

It has two purposes:

1. A real product that can be published on Google Play and shown with pride.
2. A way for its owner to learn to engineer, design and ship a production mobile and web product. The owner writes the code where practical. The mentor explains, sets one task at a time and reviews.

**What makes it different (owner):** the fastest expense logging. Type an amount, tap a category, saved, even with no connection.

## 2. Goals

- Record a basic expense in about three seconds: open quick add, type the amount, tap a category.
- Never lose an expense because of the network.
- Answer three questions on Home without scrolling: how much do I have, how much have I spent, where is it going.
- Keep every balance and report exactly right.
- Keep each user's data private to them.
- Publish on Google Play.

**Signs of success (call):** the owner uses Spendly as their only tracker for 30 days, and at least 12 testers complete the closed test.

### Not in the first release

Recurring payments, savings goals, receipts and OCR, push notifications, biometric lock, tags, subcategories, statement import, SMS capture, bank sync, multiple currencies, widgets, AI features, and an App Store release. iOS must stay possible, so no Android-only code without a reason.

### What would make this a failure

- Totals that are wrong or that disagree between phone and web.
- Quick add that waits for the network or asks unnecessary questions.
- An insight that isn't backed by the user's own transactions.
- A website wrapped up as a mobile app, or a demo made of screenshots.
- A finished codebase the owner can't explain.

## 3. Research

Facts were checked on 26 December 2026. Store and review details come from listings and third-party pages, so recheck them before quoting them publicly.

### Competitors

| App | What it does well | Opening for Spendly |
|---|---|---|
| [Money Manager](https://apps.apple.com/us/app/id560481810) | Double-entry accounts, budgets, a strong free tier | Reviewers call it unintuitive and mention limits syncing between devices |
| [Axio](https://www.apkmirror.com/apk/axio-digital-pvt-ltd/axio-expense-tracker-bnpl/) | Large Indian user base; formerly Walnut | Run by a lender and sits alongside pay-later credit. Spendly sells no credit |
| [Fold](https://echai.ventures/wealth/r/fold-expense-tracker-and-budget--t5-su-money-1-r052) | Automatic bank data through Account Aggregator, polished design | Relies on linked accounts; cash still needs quick manual entry |
| [Wallet](https://budgetbakers.com/en/products/wallet/) | Planned payments, budgets, broad bank sync | A review says most complaints concern bank sync |
| [FinArt](https://play.google.com/store/apps/details?id=com.finart) | Reads bank SMS automatically, privacy messaging | Depends on message parsing; one reviewer couldn't edit default categories |

The "opening" column is our interpretation, not a verified fact.

### Constraints

| Finding | Effect |
|---|---|
| [Spring Boot 3.5 open-source support ended 30 June 2026; 4.2 runs to 31 December 2027](https://api.spring.io/projects/spring-boot/generations) | Use Spring Boot 4.2.x, not 3.5.x |
| [Google Play lists budget apps as a possible exception for reading SMS](https://support.google.com/googleplay/android-developer/answer/10208820?hl=en), subject to review, a declaration, and SMS being core to the app | Later investigation only; approval is never assumed |
| [Account Aggregator data users must be regulated entities](https://financialservices.gov.in/beta/en/account-aggregator-framework) | Bank sync is a licensing question, not just a feature |
| [New personal Play accounts need 12 testers opted in for 14 continuous days](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) before applying for production | Recruit testers from about Phase 8 |
| [Play requires account deletion in the app and through a web link](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en) | Both ship in the first release |
| Several App Store apps are already called Spendly, [for example this one](https://apps.apple.com/us/app/-/id6756410877) | Keep the name (owner's brief); check trademarks and store availability before spending on branding |

## 4. First release

| Area | Included |
|---|---|
| Sign-in | Register, log in, log out, email verification, password reset, profile editing, account deletion |
| Quick add | Expenses and income, online or offline |
| Accounts | Cash, savings, current, credit card, digital wallet, other; opening balance, edit, archive |
| Transfers | Between the user's own accounts, including card bill payments |
| Transactions | Details, edit, delete, search, filters, sorting |
| Categories | The defaults below, plus custom ones with an icon and colour |
| Home | Balance, spending against budget, categories, recent items, month picker |
| Budgets | One overall monthly budget and one per category, with history |
| Insights | Income against spending, six-month trend, savings rate, four rules (section 7) |
| Export | CSV for a date range, with an April to March preset |
| Website | Landing page, live demo, logged-in web app |

**Next update:** recurring payments and reminders, savings goals, receipts then OCR, push notifications, biometric lock, tags and subcategories.
**Later:** statement import, SMS capture, bank sync, currencies, widgets.

Transaction fields are amount, type, category, account, date and time, merchant or recipient, description, payment method and notes. Payment methods are UPI, cash, debit card, credit card, NEFT, IMPS, RTGS and other. Only amount, type, category and account are required, and account is prefilled.

### Default categories

These come from the owner's original project brief. Short labels are used where space is tight.

- **Expense:** Food and Dining (Food), Groceries, Transportation (Transport), Fuel, Shopping, Entertainment, Healthcare (Health), Education, Rent, Utilities (Bills), Travel, Subscriptions, Personal Care, Investments, Other.
- **Income:** Salary, Freelancing, Business, Interest, Investments, Gifts, Other.

## 5. Approaches considered

### Main strength

1. **Fastest logging. Chosen (owner).** Works on both platforms with no special permission. Users must build the habit.
2. Automatic SMS capture. Least effort for users, but depends on Google's approval and parser upkeep, and is weaker on iOS.
3. Deepest insights from statement import. Good to showcase, less reason to open daily.

### Offline storage

1. **Offline queue. Chosen (owner).** New entries wait in SQLite on the phone and upload later. Balance rules live only in Java. Editing synced entries and making transfers need a connection.
2. Full local copy with two-way sync. Everything works offline, but it needs conflict handling and the money rules written twice.
3. Online only. Simplest, but an expense can be lost offline.

IDs created on the phone, version numbers and soft deletes are included from the start so option 2 stays possible.

### Demo

1. **Temporary guest accounts on the real backend. Chosen (owner).** One set of rules, and the demo is the real web app.
2. Browser-only demo. Cheaper to run, but duplicates the money rules in JavaScript.

### Brand direction

1. **Tide. Chosen (owner).** Calm navy and mint.
2. Plainly. Led with a sentence; its daily spending amount was kept for Budgets.
3. Patchwork. Coloured blocks; cramped with many categories.

## 6. Architecture

```
Phone app (Expo)              Web app and landing page (React)
  offline queue (SQLite)        demo uses a guest account
          \                        /
           \   HTTPS, JSON, JWT   /
            Spring Boot backend
          (one app, separate modules)
                    |
               PostgreSQL
```

The backend is a modular monolith: one deployable program, divided by feature (`user`, `account`, `transaction`, `category`, `budget`, `analytics`, `export`, `demo`, plus `security`, `common`, `config`). A module calls another module's service, never its repository. Modules for later features are added when needed, not as empty folders.

**One repository (call):** `backend/`, `mobile/`, `web/`, `docs/`.

### Stack

| Part | Choice | Change from the brief |
|---|---|---|
| Backend | Java 21, Spring Boot 4.2.x, Maven, Spring Web, Data JPA, Security, Validation, Flyway, OpenAPI | 4.2 replaces 3.5, which no longer gets free fixes. Security examples written for 3.x may need adjusting |
| Database | PostgreSQL, current stable version | None |
| Backend tests | JUnit 5, Mockito, Testcontainers | Testcontainers added so tests run on real PostgreSQL |
| Mobile | Expo (latest stable SDK when Phase 4 starts), JavaScript, Expo Router, TanStack Query, Axios, SecureStore, Expo SQLite, Reanimated, SVG | None |
| Web | React, Vite, JavaScript, Tailwind CSS, React Router, TanStack Query, Axios, Recharts | TanStack Query added so both clients load data the same way |
| Delivery | Docker Compose locally, EAS Build, GitHub | Hosting chosen in Phase 3 (section 12) |

Exact versions are pinned when each project is created.

### API rules

- All paths start with `/api/v1`.
- Money travels as text, such as `"250.00"`, because JavaScript numbers can introduce rounding errors.
- Errors use the standard `application/problem+json` format, with a field list for validation errors.
- Lists are paged. Transactions sort by date, newest first, by default.
- The user always comes from the access token. A user ID in a request is never accepted.
- Another user's record returns 404, the same as one that doesn't exist.
- Editable records carry a version. Saving over a newer version returns 409, and the app reloads it.

### Offline queue

1. The phone creates a UUID, writes the entry to SQLite, and shows it immediately as "Waiting to sync".
2. Entries upload when there's a connection, on app open and after each save.
3. If the server has already saved that ID for that user, it returns the saved record instead of creating another.
4. On success, the entry leaves the queue and the affected data reloads.

| Case | Behaviour |
|---|---|
| Network or server error | Keep the entry and retry with increasing delays |
| Session expired | Refresh the session and retry; if that fails, keep the entry and ask the user to log in |
| Server rejects the entry | Mark it "Needs attention" and let the user fix or delete it |
| Edit or undo before any upload attempt | Change or remove the queued entry |
| Edit or undo when an upload may have succeeded | Keep the change in the queue. Send the original first, then the edit or delete |
| Undo after upload, while offline | Keep the delete in the queue until it's confirmed |
| The server already deleted that ID | Never recreate it; the phone drops the entry |
| Category archived meanwhile | Accept the entry |
| Account archived meanwhile | Accept the entry and reopen the account, with a notice |
| Logging out with entries waiting | Warn first; never discard silently |
| Another user logs in on the phone | Each queue belongs to one user and is never shown to another |

The queue covers new income and expenses, plus edits and deletes of those same entries until the server confirms them. Requests for one entry are sent one at a time, in order. Changing older entries still needs a connection.

On Home, waiting entries are added to the balance (following the opening date rule), this month's spending, category totals and budget left, so the screen always agrees with itself **(call)**. This is simple addition in whole paise. Insights come only from the server and update after syncing.

Accounts, categories and recent transactions are cached for offline viewing.

## 7. Money rules

These rules are fixed (owner approved). Changing one needs a design change.

1. A transaction is income, an expense or a transfer.
2. Each transaction creates signed entries against accounts. Income and expenses create one. Transfers create exactly two that add up to zero.
3. Each opening balance has a date. Balance = opening balance + the sum of the account's entries from that date onwards. It is never stored separately. Entries dated earlier still count in spending reports but don't change today's balance.
4. Transfers are left out of income, spending, budgets and insights. A card bill payment is a transfer.
5. Creating, editing or deleting a transaction and its entries happens in one database transaction.
6. Amounts are `NUMERIC(19,2)` and `BigDecimal`, always positive on the transaction; the sign lives on the entry. Rounding, where needed, is half up.

Example:

```
Lunch by UPI, ₹250        Savings  −250
Move ₹2,000 to cash       Savings  −2,000    Cash  +2,000
Shoes on credit card      Card     −3,000
Pay the card bill         Savings  −3,000    Card  +3,000
```

Backdated example: an account opens on 10 June with ₹10,000. A ₹500 dinner dated 3 June is added later. The balance stays ₹10,000, and June spending rises by ₹500.

Further rules (call):

- Entries dated on the opening date itself count towards the balance. For a transfer, each account applies its own opening date.
- When a backdated entry doesn't change the balance, the app says so briefly.
- A credit card's balance is negative when money is owed. Total balance includes it, labelled "after card dues".
- Accounts may go negative, because the app records what happened rather than controlling it.
- Archived accounts leave pickers and the total but keep their history. Only accounts with a zero balance can be archived. If a later change makes the balance non-zero, the account reopens, so money never disappears from the total.
- Each transaction stores its exact time and the user's local date. The local date comes from the device's time zone when the entry is made, and the app sends both. Reports use the local date, so travel or a time zone change never moves old spending to another month. The profile time zone, Asia/Kolkata by default, is used only when no device is involved.
- Dates in the future aren't allowed until recurring payments exist. The device checks this against its own date; the server allows for time zone differences.
- Refunds are recorded as income in the first release. A proper refund link to the original expense comes later.

### Budgets

- A budget amount applies from a chosen month onwards until changed, so it carries forward and past months keep their history.
- The overall budget is independent of category budgets. They don't have to add up.
- Remaining per day = amount left ÷ days left, including today. It's hidden when there's no overall budget. When the budget is exceeded, the app shows the amount over instead.
- With no overall budget, Home shows total spending and invites the user to set one.

### Insights

Each insight shows the figures behind it and is hidden when there isn't enough data.

1. **Category change:** this month to date against the same days last month, when the change is at least 15% and ₹500 and last month wasn't zero.
2. **Budget warning:** a category at 80% or more, or over its budget.
3. **Largest expense** this month.
4. **Pace:** share of overall budget used against share of the month passed.

Savings rate = (income − expenses) ÷ income. It's hidden when there's no income.

## 8. Database outline

Each module's exact tables are designed in its own phase.

| Table | Holds | Key rules |
|---|---|---|
| `users` | Email, password hash, name, time zone, guest flag, expiry | Unique email, ignoring case; guests have no email |
| `refresh_tokens` | Hashed long-lived login tokens | Belongs to a user; can be revoked |
| `one_time_tokens` | Hashed email verification and reset tokens | Expires; single use |
| `accounts` | Name, type, currency, opening balance and its date, archived flag | Belongs to a user |
| `categories` | Name, income or expense, icon, colour, archived flag | Belongs to a user; defaults copied at sign-up |
| `transactions` | Type, amount, category, time, local date, details, version, deleted time | ID may come from the phone; amount above zero |
| `account_entries` | Transaction, account, signed amount | Never zero; one row per transaction and account |
| `budgets` | Category or overall, month it starts, amount | One per user, category and start month |

- **Keys:** UUIDs throughout.
- **Ownership:** foreign keys include `user_id` where practical, so the database itself refuses to link one user's transaction to another's account.
- **Indexes:** transactions by user and local date; entries by account. Others are added when a measured query needs them.
- **Deletes:** transactions are soft deleted and their entries removed, so balances stay right. Categories and accounts in use are archived. Deleting a user removes everything they own.
- **Normalisation:** each fact is stored once. If summing entries becomes slow, add monthly balance snapshots that can be rebuilt from entries.
- **Currency:** a column exists from the start, but only INR is accepted.

## 9. Security and privacy

- Passwords are hashed with BCrypt through Spring Security.
- Access tokens last 15 minutes. Refresh tokens last 30 days, are replaced on each use, and are stored hashed. Reusing an old one ends that login.
- The phone keeps its refresh token in SecureStore. The web keeps it in a secure, HTTP-only, same-site cookie and holds the access token only in memory.
- People can use the app before verifying their email, with a reminder shown. **(call)**
- Login, registration, password reset and demo creation are rate limited.
- Login and reset messages never reveal whether an email is registered.
- Logs never contain passwords, tokens, amounts, merchants or notes.
- Production uses HTTPS only. Secrets come from environment variables, with a documented example file containing no real values.
- Account deletion asks for the password, then removes all data permanently from the live database. A public web page offers the same. Backup retention is stated in the privacy policy.
- Every feature that reads user data has a test proving that a second user can't reach it.
- No financial data goes to an AI or analytics service.

## 10. Public demo

- "Try the demo" creates a guest user, fills it with fictional data and opens the web app.
- Sample dates are relative to today, so the demo always looks current.
- A guest is an ordinary user to the money code, so the same isolation applies.
- A "Sample data" label and a reset button are always visible. Reset deletes the guest's data and creates it again.
- Guests expire after 24 hours, and an hourly job deletes them.
- Guests can't send email, change login details or upload files.
- Creation is limited to 5 an hour per network address **(call)**, adjustable without a code change.
- The demo is web only.

## 11. Brand and interface

Direction: **Tide (owner)**. Mockups are in [docs/design](../../design/). They guide layout and feel; Phase 2 sets the final values.

| Element | Decision |
|---|---|
| Icon | An S drawn as one continuous rounded line, mint on navy |
| Navy | `#0E1B3D` |
| Mint | `#7FE3BF`, for main buttons, budget progress and the current month; never for text on white |
| Light surfaces | White, `#EEF1F8`, `#E7EBF4` |
| Dark surfaces | `#0A1226`, `#141F3D`, `#18244A` |
| Secondary text | `#5D6884` on light, `#9AA8C9` on dark |
| Alert | `#B83A24` on light, `#FF9D89` on dark, for over budget and Delete |
| Typeface | Figtree, with tabular figures for amounts |

- **Navigation:** Home, History, Add, Budgets, Insights. Accounts opens from the balance. A profile button at the top right of Home opens settings.
- **Quick add:** the keypad is already open. The account defaults to the last one used and the date to now. Tapping a category saves, and Undo shows briefly. "More" opens the optional fields. Common categories come first.
- **Themes:** light and dark, following the phone by default.
- **Accessibility:** text contrast of at least 4.5:1, touch targets of at least 44 points, support for larger text and reduced motion, and colour never used alone to carry meaning.
- **Shared values:** colours, spacing and type live in one file used by both mobile and web. Components are built separately, since phone and web work differently.
- **Numbers:** Indian grouping, such as ₹1,25,000.
- **Voice:** plain and calm. No blame about spending.

### Essential screens

Mocked up: Home, quick add, History, transaction details, Accounts, Budgets, Insights, and the top of the landing page.

To design in Phase 2: welcome and sign-in, first-time setup, transfers, category management, settings, empty, loading and error states, the web app, and the rest of the landing page.

**First-time setup (call):** one screen asks for the starting balances of a bank account and cash. The opening date is today. Both can be skipped, and a Cash account always exists, so quick add works immediately.

## 12. Roadmap

| Phase | Result | Done when |
|---|---|---|
| 1. Planning | This document | Approved |
| 2. Design system | Shared values, components, remaining screens | Screens approved in light and dark |
| 3. Backend foundation | Spring Boot, PostgreSQL, Flyway, errors, API docs, automated tests on GitHub | Health check responds from a public HTTPS address |
| 4. Mobile foundation | Expo app with navigation and the design system | Runs on the owner's phone and reaches the backend |
| 5. Sign-in and accounts | Full sign-in, profile, accounts | Isolation tests pass; login survives an app restart |
| 6. Transactions | Categories, quick add, transfers, history, offline queue | Entries made in flight mode sync exactly once |
| 7. Home | Live Home screen | Figures match hand-checked sample data |
| 8. Budgets, insights, export | Full mobile feature set, plus a separate production environment with daily backups | A backup has been restored successfully; the owner then starts daily use and tester recruitment begins |
| 9. Web app | Same features in a browser | A change on one device appears on the other after refresh |
| 10. Website and demo | Landing page and guest accounts | Two demo visitors can't affect each other |
| 11. Release | Security review, performance, monitoring, Play submission | Google approves production access |

This changes the brief's order: the offline queue moves from Phase 13 to 6, the first deployment moves to Phase 3, and the web app follows mobile **(owner approved)**.

Hosting is compared on cost, region and sleep behaviour at the start of Phase 3. From Phase 8, real data is kept through to release and never wiped. The backend must not take long to wake, or the demo and first sync will feel broken.

### How each feature is built

Explain the need and concepts, design it, split it into small tasks, let the owner attempt each one, review the code, test it, then summarise. Unfamiliar ideas are compared with Python, Java or React. The next feature starts only when the current one works and is understood. `docs/progress.md` tracks phase, decisions, debt, bugs and the next task.

### Testing

- Money rules are written test first, including edits, deletes, transfers, card payments and backdated entries.
- API tests run against real PostgreSQL.
- The offline queue is tested for lost connections, duplicate uploads, app restarts and user switching.
- Each phase ends with a check on a real Android phone.

## 13. Publishing on Android

1. **Development build:** EAS Build makes an installable app with developer tools.
2. **Preview APK:** installed directly on phones for early feedback.
3. **Production AAB:** the signed format Google Play requires.
4. **Play Console:** the owner creates the developer account and pays the registration fee, then adds the listing, privacy policy, data safety form and deletion link.
5. **Closed test:** at least 12 testers for 14 continuous days.
6. **Production access:** apply, then wait for Google's review. Approval isn't automatic.

An iOS release would follow through EAS and needs a paid Apple developer account.

## 14. Risks

| Risk | Response |
|---|---|
| Users don't keep up manual entry | Protect the three-second flow; add recurring payments first after release |
| The name conflicts with an existing brand | Trademark check before branding spend; keep the name in one configuration place |
| Scope grows before release | New ideas go to "Next update" unless this document changes |
| Learning and shipping pull against each other | The owner writes core features; the mentor may help more with repetitive parts, with every change explained |
| Hosting costs or demo abuse | Rate limits, guest expiry and a spending alert |

## 15. Left to each phase

Exact endpoints and columns, library versions, hosting and email providers, animation details, and component structure. Each must respect sections 6, 7 and 9.
