# Phase 6a: categories, quick add and History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A person can record expenses and income by tap-to-save quick add, see them in History grouped by day, and edit or delete them, with account balances following the money rules.

**Architecture:** Two new backend modules. `category` holds the per-person categories, copied from a SQL function at registration and by migration. `transaction` holds transactions and talks to `account` through `AccountService`. The `account` module owns `account_entries` and balances, so no module ever reads another's tables, and there is no service cycle (`TransactionService → AccountService`, `TransactionService → CategoryService`). The phone creates each transaction's UUID, and the server answers a repeated ID with the saved record. The app adds a categories and transactions API layer, a toast provider for "Saved · Undo", the real Add tab, History and an Edit screen.

**Tech Stack:** Spring Boot 4.2.1, Java 21, Jackson 3, Flyway, PostgreSQL 19, Testcontainers 2; Expo SDK 58, expo-router 58, TanStack Query 5, axios, jest-expo + RNTL 14, `expo-crypto` (new).

**Spec:** [docs/superpowers/specs/2026-12-30-phase-6-transactions-design.md](../specs/2026-12-30-phase-6-transactions-design.md) (sections 5 and 6, the parts marked 6a). Money rules: [Phase 1 design, section 7](../specs/2026-12-26-spendly-phase-1-design.md).

## Global Constraints

- Money is `NUMERIC(19,2)` / `BigDecimal` on the server and text such as `"250.00"` in JSON and in the app. Never float or double, and never a JavaScript number for an amount.
- Transaction amounts must be above zero, with at most 9 digits before the point and 2 after (up to ₹99,99,99,999.99).
- An amount sent as a JSON number is refused with 400 `validation` and the field name.
- The user always comes from the access token. Another user's record is 404, the same as a missing one.
- Balance = opening balance + the sum of the account's entries dated on or after its opening date. It is never stored.
- An expense makes one negative entry, income one positive entry. Create, edit and delete change the transaction and its entries in one database transaction.
- Repeated create ID: same user, not deleted → 200 with the saved record, unchanged. Same user, deleted → 410 `transaction_deleted`. Another user's ID → 409 `conflict`.
- GET or PUT on a deleted transaction → 410 `transaction_deleted`. DELETE is 200 with `{reopenedAccounts}`, also when repeated.
- After any create, edit or delete, an archived account the transaction touched before or after the change reopens if its balance is now not zero. A name clash adds " (restored)", within 40 characters.
- Field limits: category name 1–30; merchant ≤ 60; description ≤ 100; notes ≤ 500. Payment method is `upi|cash|debit_card|credit_card|neft|imps|rtgs|other` or empty.
- In 6a `type` is `expense|income` only. Transfers arrive in 6b.
- Logs never contain amounts, merchants, descriptions or notes.
- Wording follows the Phase 2 voice: plain, short and calm. The screens follow `design/screens/manage.html`, `states.html` and the `quickAdd` mockup in `design/screens/parts.js`.
- Quick add uses the phone's own number keyboard, and the categories and Save stay visible above it (owner, 26 December 2026).
- Commits use the repo-local author and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**Ruling on the date limit:** the spec says the local date "can't be after tomorrow in UTC+14". Its stated purpose is to never refuse a date that is today somewhere. Today in UTC+14 is already the latest date anywhere, so the limit is `localDate <= LocalDate.now(ZoneOffset.ofHours(14))`. "Tomorrow" there would accept real future dates. Cost if wrong: someone in UTC+14 just after midnight might be refused for under a minute. In practice, none.

## Review Focus

1. **Two identical creates arriving at the same moment** (a double tap, a retry racing the first request). Expected: one transaction, and both answers are the saved record. The insert's unique-key failure is caught and turned into a re-read, never a 500. Test: `aCreateRaceStillGivesOneTransaction` (Task 3).
2. **Editing a transaction onto another account, or changing its date across the account's opening date.** Expected: both accounts' balances are right afterwards, and the old account reopens if it was archived and is now non-zero. Test: `movingAnExpenseToAnotherAccountMovesTheBalance` (Task 4).
3. **Changing an account's opening date after it has entries.** Expected: the balance recounts from the new date, because the balance is calculated, not stored. Test: `changingTheOpeningDateRecountsTheBalance` (Task 2).
4. **Undo tapped before the save's answer has come back.** Expected: the delete waits for the save, so it never deletes an ID the server hasn't seen yet and leaves the expense behind. Test: `undoWhileSavingDeletesAfterTheSave` (Task 7).
5. **A typed amount like `0`, `0.00` or `.`** on tap-to-save. Expected: nothing is saved, and "Type an amount first" appears. Test: `aZeroAmountNeverSaves` (Task 7).

---

### Task 1: Categories on the server

**Files:**
- Create: `backend/src/main/resources/db/migration/V6__categories.sql`
- Create: `backend/src/main/java/app/spendly/category/{Category.java, CategoryRepository.java, CategoryService.java, CategoryController.java}`
- Modify: `backend/src/main/java/app/spendly/user/UserService.java` (registration)
- Test: `backend/src/test/java/app/spendly/category/CategoryTest.java`

**Interfaces:**
- Produces:
  - Table `categories(id uuid pk, user_id fk users on delete cascade, kind varchar(10) check in ('expense','income'), name varchar(30), icon varchar(30), colour varchar(10) check in ('blue','green','amber','coral','violet','teal'), position int, fallback boolean default false, archived_at, version bigint, created_at, updated_at, unique (user_id, id))`. Also a unique index on `(user_id, kind, lower(name)) where archived_at is null`.
  - SQL function `copy_default_categories(p_user uuid) returns void`, which inserts the 22 defaults in spec order, with `fallback = true` on both "Other" rows. V6 ends with `select copy_default_categories(id) from users;`.
  - `CategoryService.createDefaults(UUID userId)`, which calls the function through `JdbcTemplate`. `UserService.register` calls it after `createDefaultCash`.
  - `CategoryService.requireUsable(UUID userId, UUID categoryId, String kind) -> Category`. It throws `FieldProblem("categoryId", …)` when the category is missing, belongs to someone else, or is the wrong kind. Archived categories are allowed.
  - `GET /api/v1/categories[?includeArchived=true]` returns `{categories:[{id, kind, name, icon, colour, position, fallback, archived, recentUses, version}]}`, ordered by kind then position. `recentUses` is 0 until Task 4.
- Default names, icons and colours, in order. Use the short names. The colours rotate through blue, green, amber, coral, violet, teal.
  - Expense: Food `food`, Groceries `groceries`, Transport `transport`, Fuel `fuel`, Shopping `shopping`, Entertainment `entertainment`, Health `health`, Education `education`, Rent `home`, Bills `bills`, Travel `travel`, Subscriptions `subscriptions`, Personal Care `personal-care`, Investments `investments`, Other `more`.
  - Income: Salary `salary`, Freelancing `freelancing`, Business `business`, Interest `interest`, Investments `investments`, Gifts `gifts`, Other `more`.

- [ ] **Step 1: Write the failing tests** in `CategoryTest extends UserTestSupport`:
  - `registeringCopiesTheDefaultCategories`: the list has 15 `expense` and 7 `income` categories. The first expense is `Food` with icon `food`. Exactly two have `fallback: true`, both named `Other`. Every `recentUses` is 0.
  - `anExistingUserGetsTheDefaultsFromTheFunction`: insert a bare `users` row through `JdbcTemplate`, call `select copy_default_categories(?)`, and count 22 rows for that user.
  - `categoriesAreIsolated`: user B's list contains none of user A's IDs.
  - `archivedCategoriesAreHiddenUnlessAsked`: archive one through SQL, then check that it's missing by default and present with `archived: true` when `?includeArchived=true`.
- [ ] **Step 2: Run them and see them fail.** Run `./mvnw -q test -Dtest=CategoryTest` in `backend`. Expected: FAIL (404 on `/api/v1/categories`).
- [ ] **Step 3: Implement** the migration, the entity, the repository (`findByUserIdOrderByKindAscPositionAsc`), the service and the controller, following the `account` module's style: package-private classes, the user from `users.current(jwt)`, and a malformed ID treated as 404. Wire `createDefaults` into registration.
- [ ] **Step 4: Run** `./mvnw -q test`. Expected: all pass, including the existing 81.
- [ ] **Step 5: Commit** with the message `feat: add default categories for every person`.

### Task 2: Entries and calculated balances in the account module

**Files:**
- Create: `backend/src/main/resources/db/migration/V7__transactions.sql`
- Create: `backend/src/main/java/app/spendly/account/{AccountEntry.java, EntryRepository.java}`
- Modify: `backend/src/main/java/app/spendly/account/AccountService.java`, `AccountController.java`
- Test: `backend/src/test/java/app/spendly/account/BalanceTest.java`

**Interfaces:**
- Produces:
  - V7 creates `transactions` with the columns in spec section 5. It has `check (amount > 0)` and a type check of `expense|income|transfer`, where transfers are allowed by the schema but not by the 6a API. The foreign key `(user_id, category_id)` references `categories(user_id, id)`. It is `unique (user_id, id)`, with the index `(user_id, local_date desc, occurred_at desc) where deleted_at is null`.
  - V7 also creates `account_entries(id, user_id, transaction_id, account_id, amount numeric(19,2) check (amount <> 0), local_date)`. Foreign key `(user_id, transaction_id)` references transactions on delete cascade, and `(user_id, account_id)` references accounts. It has `unique (transaction_id, account_id)` and the index `(account_id, local_date)`.
  - `record EntryLine(UUID accountId, BigDecimal amount)` (public, in `account`).
  - `record Reopened(String id, String name)` (public).
  - `AccountService.requireUsable(UUID userId, UUID accountId, String field) -> void`. It throws `FieldProblem(field, "Choose one of your accounts.")` when the account is missing or not the user's. Archived accounts are allowed.
  - `AccountService.replaceEntries(UUID userId, UUID transactionId, LocalDate localDate, List<EntryLine> lines) -> List<Reopened>`. It deletes the transaction's old entries, writes the new ones, then applies the reopen rule to the union of the old and new account IDs. An empty `lines` removes all entries, which is what delete uses.
  - `balanceOf(Account)` sums entries with `local_date >= opening_date`. `list(...)` gets every balance from one grouped query, `EntryRepository.balancesFor(UUID userId) -> List<Object[]>` or a projection.
  - `reopen(Account)` (private) restores the account. If `openNameTaken`, it renames to `name + " (restored)"`, cut so the result is ≤ 40 characters.

- [ ] **Step 1: Write the failing tests** in `BalanceTest extends UserTestSupport`. Insert transactions and entries through `JdbcTemplate`: no transaction API exists yet, and these tests pin the balance rule alone.
  - `entriesFromTheOpeningDateCountTowardsTheBalance`: opening ₹10,000 on 10 June, with a −250.00 entry on 10 June and one on 12 June. The balance is `"9500.00"`.
  - `entriesBeforeTheOpeningDateDoNotChangeTheBalance`: a −500.00 entry on 3 June leaves `"10000.00"`.
  - `changingTheOpeningDateRecountsTheBalance`: move the opening date to 1 June through `PUT /accounts/{id}`. Now the 3 June entry counts, giving `"9500.00"`.
  - `theTotalAddsEveryOpenBalance`: the list's `total` and `cardDues` include the entries.
  - `anEntryCannotPointAtAnotherUsersAccount`: inserting an entry with user A's `user_id` and user B's account fails with `DataIntegrityViolationException`.
- [ ] **Step 2: Run** `./mvnw -q test -Dtest=BalanceTest`. Expected: FAIL (balance equals the opening balance).
- [ ] **Step 3: Implement** V7, `AccountEntry`, `EntryRepository` and the new `AccountService` methods. `canArchive` and `archive` already call `balanceOf`, so they follow automatically.
- [ ] **Step 4: Run** `./mvnw -q test`. Expected: all pass.
- [ ] **Step 5: Commit** with the message `feat: count account entries in balances`.

### Task 3: Creating, reading and deleting transactions

**Files:**
- Create: `backend/src/main/java/app/spendly/transaction/{Transaction.java, TransactionRepository.java, TransactionService.java, TransactionController.java}`
- Modify: `backend/src/main/java/app/spendly/common/ApiProblem.java` (`TRANSACTION_DELETED`), `JsonConfig.java` and `ApiExceptionHandler.java` (refuse JSON numbers for amounts)
- Test: `backend/src/test/java/app/spendly/transaction/TransactionTest.java`, `backend/src/test/java/app/spendly/MoneyJsonTest.java`

**Interfaces:**
- Consumes: `AccountService.requireUsable`, `replaceEntries`, `EntryLine`, `Reopened` (Task 2), and `CategoryService.requireUsable` (Task 1).
- Produces:
  - `POST /api/v1/transactions` takes `{id, type, amount, categoryId, accountId, occurredAt, localDate, timeZone, merchant?, description?, paymentMethod?, notes?}`. It returns 201 `TransactionView`, or 200 for a repeat.
  - `TransactionView` is `{id, type, amount, categoryId, accountId, occurredAt, localDate, timeZone, merchant, description, paymentMethod, notes, version, reopenedAccounts:[{id,name}]}`. `reopenedAccounts` is `[]` on GET and on a repeat.
  - `GET /api/v1/transactions/{id}` returns `TransactionView`, or 410 when deleted.
  - `DELETE /api/v1/transactions/{id}` returns 200 `{reopenedAccounts}`.
  - `ApiProblem.TRANSACTION_DELETED` is 410 with code `transaction_deleted`, title "This was deleted" and detail "It was deleted on another device or earlier. Nothing more to do."
  - Validation: `amount` uses `@DecimalMin(value="0.01")` and `@Digits(integer=9, fraction=2)`. `type` matches `expense|income`. `timeZone` must parse with `ZoneId.of`, otherwise `FieldProblem("timeZone", …)`. `localDate <= LocalDate.now(ZoneOffset.ofHours(14))`, otherwise `FieldProblem("localDate", "The date can't be in the future.")`. Merchant, description and notes are trimmed, and blank becomes null.

- [ ] **Step 1: Write the failing tests.**
  - `MoneyJsonTest.amountsSentAsNumbersAreRefused`: posting `{"amount":250.00,"name":"Lunch"}` to the existing `/test/validate` probe gives 400 with `code: validation` and a field error on `amount`.
  - `TransactionTest`:
    - `anExpenseLowersItsAccount`: posting ₹250 to Cash gives 201, and the Cash balance becomes `"-250.00"`.
    - `incomeRaisesItsAccount`: ₹5000 of Salary income makes the balance `"5000.00"`.
    - `theSameIdTwiceGivesOneTransaction`: the second POST with the same ID and a different amount gives 200 with the first amount. There is one row in `transactions`, and the balance moved once.
    - `aCreateRaceStillGivesOneTransaction`: send two identical POSTs in parallel with `CompletableFuture`. The answers are one 201 and one 200 (or two 200s), and there is one row.
    - `aDeletedIdGives410`: create, delete, create again gives 410 `transaction_deleted`. GET also gives 410.
    - `anotherUsersIdGives409`: user B posting user A's ID gives 409 `conflict`, and the body contains neither A's amount nor A's merchant.
    - `deleteRemovesEntriesAndIsSafeToRepeat`: the balance returns to the opening balance, and a second DELETE gives 200.
    - `refusedInputs`: amount `"0"`, `"-5"`, `"1000000000.00"` and `"1.234"`; a future `localDate` (today in UTC+14 plus one day); an income category on an expense; another user's account; type `transfer`. Each gives 400 with the expected field.
    - `transactionsAreIsolated`: B gets 404 on GET and DELETE of A's transaction.
    - `anEntryOnAnArchivedAccountReopensIt`: create Paytm at ₹0, archive it, post a ₹100 expense to it. The response lists Paytm in `reopenedAccounts`, and the account is no longer archived.
    - `aBackdatedEntryLeavesAnArchivedAccountArchived`: the same, but dated before Paytm's opening date. `reopenedAccounts` is empty.
    - `transactionDetailsNeverReachTheLog`: use `@ExtendWith(OutputCaptureExtension.class)`. Create with merchant `"Corner Cafe 7Q"` and notes `"note-7Q"`, amount `"777.77"`. After `awaitLog(output, "/api/v1/transactions")`, the output contains none of the three.
- [ ] **Step 2: Run** `./mvnw -q test -Dtest=TransactionTest,MoneyJsonTest`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - `TransactionService.create(UUID userId, CreateRequest)`. First look up the ID. If it exists and is the user's, return it or throw 410. If it exists and is another user's, throw 409. Otherwise validate, save, and call `replaceEntries` with one line: `-amount` for an expense, `+amount` for income.
  - Wrap the insert so that a `DataIntegrityViolationException` on the primary key re-runs the lookup in a new transaction. Use `TransactionTemplate` with `PROPAGATION_REQUIRES_NEW`, or a retry in the controller.
  - Delete sets `deleted_at`, bumps the version and calls `replaceEntries(…, List.of())`.
  - For JSON numbers, register a `BigDecimal` deserializer that accepts only string tokens. The handler maps the resulting `MismatchedInputException` to 400 `validation`, taking the field from the JSON path.
- [ ] **Step 4: Run** `./mvnw -q test`. Expected: all pass. Account tests still post amounts as strings.
- [ ] **Step 5: Commit** with the message `feat: record expenses and income, once per ID`.

### Task 4: Editing, listing with day totals, and recent uses

**Files:**
- Modify: the `transaction/*` files, and `category/CategoryService.java` (recentUses)
- Test: `TransactionTest.java`, `CategoryTest.java`

**Interfaces:**
- Produces:
  - `PUT /api/v1/transactions/{id}` takes the create body minus `id`, plus `version` (required). `type` may switch between `expense` and `income`, and the category must match the new kind. It returns 200 `TransactionView` with `reopenedAccounts`. A stale version gives 409 `conflict`, and a deleted transaction gives 410.
  - `GET /api/v1/transactions?page=0&size=50` returns `{items:[TransactionView], page, size, hasMore, dayTotals:[{date, spending, income}]}`. Items are ordered by `local_date desc, occurred_at desc, id desc`. `size` is capped at 100. `dayTotals` has one row for each distinct `local_date` in `items`, summed over all of the user's non-deleted transactions on that date.
  - `CategoryService` fills `recentUses` from a grouped count of the user's non-deleted transactions with `local_date >= today − 90 days`, in the user's time zone. Call it through a `TransactionService.usesSince(UUID userId, LocalDate from) -> Map<UUID, Long>`, injected into the category controller to avoid a cycle. `CategoryService` never depends on `TransactionService`.

- [ ] **Step 1: Write the failing tests.**
  - `editingChangesAmountAndBalance`: ₹250 becomes ₹300. The balance is `"-300.00"` and the version goes up by one.
  - `aStaleVersionGives409`.
  - `editingADeletedTransactionGives410`.
  - `expenseCanBecomeIncome`: switching the type and choosing an income category moves the balance from −250 to +250.
  - `movingAnExpenseToAnotherAccountMovesTheBalance`: Cash goes back to 0 and the bank account drops by 250. If the old account had been archived at ₹0 with this expense counted, so it is non-zero after the move, it reopens and is listed. Set this up by archiving after a matching income.
  - `listIsNewestFirstAndPaged`: with 3 transactions and `size=2`, page 0 has the newest two and `hasMore: true`. Page 1 has one and `hasMore: false`.
  - `dayTotalsCoverTheWholeDay`: two expenses and one income on the same date, split across pages by `size=1`. Page 0's `dayTotals` for that date has the full spending and the income.
  - `deletedTransactionsLeaveTheList`.
  - `listsAreIsolated`: B's list and day totals never include A's.
  - `CategoryTest.recentUsesCountsTheLast90Days`: two Food expenses today and one 120 days ago give `recentUses: 2`.
- [ ] **Step 2: Run** `./mvnw -q test -Dtest=TransactionTest,CategoryTest`. Expected: FAIL.
- [ ] **Step 3: Implement.** Use a native or JPQL query for the page, plus one grouped query for `dayTotals` filtered by `local_date in (:dates)` and `type <> 'transfer'`.
- [ ] **Step 4: Run** `./mvnw -q test`. Expected: all pass. Also run `./mvnw -q verify` if the API docs test checks the endpoint list.
- [ ] **Step 5: Commit** with the message `feat: edit transactions and list them by day`.

### Task 5: The app's money layer

**Files:**
- Create: `mobile/src/api/categories.js`, `mobile/src/api/transactions.js`, `mobile/src/money/newId.js`, `mobile/src/components/Toast.js`, `mobile/src/components/Sheet.js`
- Modify: `mobile/src/money/dates.js`, `mobile/src/components/Icon.js`, `mobile/app/_layout.js` (ToastProvider), `mobile/package.json` (`expo-crypto` via `npx expo install expo-crypto`), `mobile/test/helpers.js`
- Test: `mobile/test/money-layer.test.js`

**Interfaces:**
- Produces:
  - `categoriesApi.list()`, `useCategories()` (key `['categories']`), and `quickCategories(categories, kind) -> Category[]`. The last returns the open categories of that kind sorted by `recentUses` desc then `position`, the first 7.
  - `transactionsApi.create(body)`, `get(id)`, `update(id, body)`, `remove(id)`, and `page(n)`. `TRANSACTIONS_KEY = ['transactions']`.
  - `useTransactionPages()` (TanStack `useInfiniteQuery`, the next page while `hasMore`) and `useTransaction(id)`.
  - `afterMoneyChange(queryClient)`, which invalidates `['accounts']`, `['transactions']` and `['categories']`.
  - `newId() -> string`, from `Crypto.randomUUID()`.
  - In `dates.js`: `deviceTimeZone() -> string`, which returns `Intl.DateTimeFormat().resolvedOptions().timeZone` or `'Asia/Kolkata'`. Also `dayLabel(isoDate, today) -> 'Today' | 'Yesterday' | 'Fri 27 Nov'`.
  - `isOffline(error) -> boolean` in `src/api/errors.js`: true when axios has no `response`.
  - `ToastProvider` and `useToast().show({ message, actionLabel?, onAction?, duration = 5000 })`. One toast at a time, `accessibilityLiveRegion="polite"`, placed above the tab bar.
  - `PickerSheet({ visible, title, options:[{value,label,icon?,note?}], selected, onPick, onClose })` and `ConfirmSheet({ visible, title, body, confirmLabel, onConfirm, onCancel })`. These are modal bottom sheets in the kit's `.sheet` style.
  - New icons, drawn in the existing 24×24 line style: `fuel` and `bills` (paths copied from `design/screens/parts.js`), plus `entertainment`, `health`, `education`, `travel`, `subscriptions`, `personal-care`, `investments`, `salary`, `freelancing`, `business`, `interest`, `gifts`. `Icon` falls back to `more` for an unknown name.
  - `helpers.js` `loggedIn` also answers `GET /api/v1/categories` (the `CATEGORIES` fixture with the 22 defaults) and `/api/v1/transactions` (an empty page).

- [ ] **Step 1: Write the failing tests:**
  - `quickCategories` puts higher `recentUses` first, breaks ties by `position`, leaves out archived categories and the other kind, and returns 7.
  - `dayLabel` gives Today, Yesterday and `Fri 27 Nov` for 2026-11-27.
  - `isOffline` is true for `{ request: {}, response: undefined }` and false for a 400.
  - The toast shows its message, and pressing its action calls `onAction`.
  - An unknown icon renders without throwing.
- [ ] **Step 2: Run** `npm test -w mobile -- money-layer`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test -w mobile`. Expected: all pass, including the existing 105.
- [ ] **Step 5: Commit** with the message `feat: add the app's categories and transactions layer`.

### Task 6: History

**Files:**
- Modify: `mobile/app/(tabs)/history.js`
- Create: `mobile/src/transactions/TransactionRow.js`
- Test: `mobile/test/history.test.js`

**Interfaces:**
- Consumes: `useTransactionPages`, `useCategories`, `useAccounts`, `dayLabel` and `deviceTimeZone`.
- Produces: `TransactionRow({ transaction, category, account, onPress })`. The icon is the category's. The title is the merchant, or else the category name. The note is "Category, Account". The value is `formatRupees(amount)`. Income shows `+₹5,000` in `positive`, and its accessibility label includes "income".
- Screen:
  - A `SectionList` grouped by `localDate`. Each header shows `dayLabel` and, when it isn't zero, that day's `spending` from `dayTotals`, as in the mockup's day row.
  - `onEndReached` loads the next page.
  - A row opens `/transaction/{id}`.
  - With no items, the existing "Nothing here yet" empty state and its Add expense button.
  - While loading the first page, "Loading your history…". On an error, the `Notice` with the problem's title.

- [ ] **Step 1: Write the failing tests:**
  - Two days of fixtures show both headers, "Today" and the earlier date, and the day total `₹290`.
  - An income row's label includes "income".
  - Scrolling to the end requests page 1 when `hasMore` is set.
  - Pressing a row navigates to the transaction.
  - An empty page still shows "Nothing here yet".
- [ ] **Step 2: Run** `npm test -w mobile -- history`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test -w mobile`. Expected: all pass.
- [ ] **Step 5: Commit** with the message `feat: show History grouped by day`.

### Task 7: Quick add

**Files:**
- Modify: `mobile/app/(tabs)/add.js`
- Create: `mobile/src/transactions/{QuickDetails.js, WhenField.js, paymentMethods.js, lastAccount.js}`
- Test: `mobile/test/quick-add.test.js`

**Interfaces:**
- Consumes: Task 5 (APIs, `newId`, `deviceTimeZone`, `isOffline`, `useToast`, `PickerSheet`), and `cleanTyped`, `showTyped` and `readAmount` from `amountInput.js`.
- Produces:
  - `lastAccount.get(userId) -> Promise<string|null>` and `lastAccount.set(userId, accountId)`, stored through `src/auth/tokenStore` under `spendly.lastAccount.<userId>`.
  - `PAYMENT_METHODS = [['upi','UPI'],['cash','Cash'],['debit_card','Debit card'],['credit_card','Credit card'],['neft','NEFT'],['imps','IMPS'],['rtgs','RTGS'],['other','Other']]`.
  - `WhenField({ value: Date, onChange })`: a date button and a time button using `DateTimePickerAndroid`, with `maximumDate` set to now.
- Behaviour:
  - Top bar: Cancel, which clears the screen and runs `router.navigate('/')`; the Expense / Income switch (`Choices`); More / Less.
  - The amount box is as in today's preview.
  - The chips are the account (from `lastAccount`, else `defaultCash`, else the first open account) and the date, labelled "Today" or `formatDate`. Each opens a picker.
  - "Tap a category to save", then 7 `CategoryTile`s from `quickCategories` and a More tile that opens a `PickerSheet` of every open category of the kind. The tiles sit directly under the amount, so the keyboard never covers them.
  - Tapping a tile with `readAmount(amount).amount` missing, or equal to `"0.00"`, shows "Type an amount first" (with `accessibilityLiveRegion`), shakes the box (an `Animated` translateX), and sends nothing.
  - On a save, the body uses `newId()`. `occurredAt` is the chosen day plus the current time, as ISO. `localDate` is that day in `deviceTimeZone()`, and `timeZone` is `deviceTimeZone()`.
  - After a save: clear the amount, store `lastAccount`, call `afterMoneyChange`, and `show({ message: 'Saved', actionLabel: 'Undo', onAction })`. When `reopenedAccounts` is set, the message is `Saved. ${name} was reopened because its balance isn't zero any more.`
  - Undo awaits the save's promise, then `remove(id)` and `afterMoneyChange`.
  - When the error is `isOffline`, keep everything and show "You're offline. Try again when you're connected." Otherwise show the problem's title, and field errors beside their fields.
  - With More open: category and account pickers, merchant, description, "Paid by" (`PickerSheet` of `PAYMENT_METHODS`), `WhenField`, notes, and a `Bottom` button "Save expense" or "Save income". Tiles only choose a category there.

- [ ] **Step 1: Write the failing tests:**
  - `aCategoryTapSaves`: type `250` and tap Food. Exactly one POST, with `amount: '250.00'`, `type: 'expense'`, Food's ID, Cash's ID, a UUID `id` and a `localDate` of today. "Saved" and "Undo" appear, and the amount clears.
  - `aZeroAmountNeverSaves`: `''`, `0`, `0.00` and `.` each show "Type an amount first", with no POST.
  - `theMostUsedCategoriesComeFirst`: a fixture where Rent has the highest `recentUses` shows Rent first.
  - `undoDeletesTheSavedExpense`: Undo sends `DELETE /api/v1/transactions/{the same id}`.
  - `undoWhileSavingDeletesAfterTheSave`: the POST resolves only after Undo is pressed, and the DELETE comes after the POST resolves.
  - `withDetailsOpenOnlySaveSaves`: open More, tap Food (no POST), fill the merchant, press "Save expense". One POST carries the merchant.
  - `incomeUsesIncomeCategories`: switch to Income. The tiles show Salary, and saving sends `type: 'income'`.
  - `offlineKeepsTheAmount`: a POST rejecting with no response keeps `₹250` and shows the offline message.
  - `aReopenedAccountIsMentioned`: the toast names the account.
- [ ] **Step 2: Run** `npm test -w mobile -- quick-add`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test -w mobile`. Expected: all pass. Then check by eye in the web preview (`npm run web -w mobile`, 390×844) against the `quickAdd` and "Quick add, more detail" mockups.
- [ ] **Step 5: Commit** with the message `feat: save expenses and income from quick add`.

### Task 8: Transaction details, edit and delete, then the docs

**Files:**
- Create: `mobile/app/transaction/[id].js`
- Modify: `mobile/app/_layout.js` (screen registration, if the Stack lists screens), `docs/progress.md`, `README.md` (API list if it has one)
- Test: `mobile/test/transaction-edit.test.js`

**Interfaces:**
- Consumes: `useTransaction`, `transactionsApi.update/remove`, `QuickDetails` fields and `WhenField` (Task 7), `ConfirmSheet`, `useToast` and `afterMoneyChange`.
- Screen:
  - The "Edit expense" mockup, with the title "Edit expense" or "Edit income".
  - The Expense / Income switch, amount (`readAmount`), merchant, category, account, When, description, Paid by and notes.
  - When `localDate` is before the chosen account's `openingDate`, the notice "This is from before your starting balance, so today's balance won't change."
  - "Save changes" sends PUT with `version`. On 409: the notice "This changed somewhere else. We've loaded the latest version.", then a refetch. On 410: go back, with the toast "This was already deleted."
  - "Delete expense" (or "Delete income") opens `ConfirmSheet` ("Delete this expense?", "It comes off your balance and History."). Confirming sends DELETE, calls `afterMoneyChange`, goes back and shows the toast "Deleted". Any `reopenedAccounts` are named in the toast as in Task 7.

- [ ] **Step 1: Write the failing tests:**
  - `editingSendsTheVersion`: change ₹250 to ₹300. The PUT carries `amount: '300.00'` and `version: 0`.
  - `theBackdatedNoticeShowsBeforeTheOpeningDate`: it appears for a date before the account's opening date and not after.
  - `deleteAsksFirst`: the first press only opens the sheet. Confirming sends one DELETE and shows "Deleted".
  - `aConflictReloads`: a 409 shows the notice and refetches the transaction.
  - `editsAreRefusedForAZeroAmount`: no PUT, and a field error on Amount.
- [ ] **Step 2: Run** `npm test -w mobile -- transaction-edit`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run all checks:**
  - `npm test -w mobile`
  - `npx expo-doctor` in `mobile`
  - `./mvnw -q verify` in `backend`
  - `npm test -w design`

  Expected: all pass, and expo-doctor 20/20.
- [ ] **Step 5: Update `docs/progress.md`.** Set the current phase to "6a built, waiting for the phone check" and the next task to the 6a phone check from spec section 7. Record the date-limit ruling, and remove the debt line "every balance equals its starting balance until Phase 6".
- [ ] **Step 6: Commit** with the message `feat: edit and delete transactions`.
