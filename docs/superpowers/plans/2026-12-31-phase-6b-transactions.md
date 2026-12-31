# Phase 6b: transfers, search and filters, and categories Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A person can move money between their own accounts and record card bill payments, and neither ever counts as spending. They can also search, filter and sort History, and add, edit and archive their own categories.

**Architecture:**
- **Transfers.** They reuse 6a's create, edit and delete path. A transfer is one transaction with two entries that add up to zero. `AccountService` already rewrites entries and reopens archived accounts, so it only needs to report both entries of each transaction.
- **Search and filters.** History's filters live in one `TransactionQuery` record, built from request parameters. One SQL builder turns it into the `where` clause shared by the page, its day totals and `/count`, so the three can never disagree.
- **Category management.** It extends the existing `category` module.
- **App.** It gains a Move money screen, which also handles card bills and editing a transfer. It also gets filters held in a small provider at the root, a Filters screen, and Categories screens under Settings.

**Tech Stack:** As in 6a: Spring Boot 4.2.1, Java 21, Jackson 3, PostgreSQL 19 with Testcontainers 2, `NamedParameterJdbcTemplate`, Expo SDK 58, expo-router, TanStack Query 5, and jest-expo with RNTL. No new dependencies.

**Spec:** [docs/superpowers/specs/2026-12-30-phase-6-transactions-design.md](../specs/2026-12-30-phase-6-transactions-design.md) (the parts marked 6b in sections 5 and 6, and section 7). Screens: `design/screens/manage.html` (Move money, Pay card bill, Categories, Edit category, History filters) and `states.html` (No search results).

## Global Constraints

- Everything in the 6a plan's Global Constraints still holds: money as text and BigDecimal, the user always from the token, another user's record is 404, no amounts or merchants in logs, the Phase 2 voice, and the commit author and trailer.
- `type` is now `expense|income|transfer`.
- **Transfers:**
  - A transfer has `fromAccountId` and `toAccountId`, and no `categoryId` or `accountId`.
  - It makes −amount on From and +amount on To. From and To must differ.
  - A transfer stays a transfer on edit. Expense and income can still swap.
  - Day spending and income totals never include transfers.
- **Search:**
  - A word matches merchant, description or notes, ignoring case.
  - If it reads as an amount (`250`, `₹1,250.50`), it also matches that exact amount.
  - `%`, `_` and `\` in a search are literal characters.
- **Filters:** `from`, `to` (inclusive local dates), `type`, `categoryId` (repeatable), `accountId`, `amountFrom`, `amountTo`.
- **Sort:** `newest|oldest|largest|smallest`. Sorted by amount, `dayTotals` is an empty list.
- **Categories:**
  - Name 1–30 characters after trimming, unique per person and kind among open categories, ignoring case.
  - Colour is one of `blue|green|amber|coral|violet|teal`.
  - Icon matches `^[a-z][a-z-]{0,29}$`; the phone offers a fixed set of 24.
  - Kind can't change.
  - Fallback ("Other") categories get 409 `cannot_archive` with their own wording.
- **Wording, exact:**
  - "This isn’t counted as spending."
  - "Records a payment you’ve made. Your card purchases are already counted."
  - "Past expenses keep this category."
  - "No matches"
  - "Search all dates"

## Rulings made while planning

- **Account filter and module rule.** The account filter reads `account_entries` through an `exists` subquery in the transaction module's SQL. That breaks the "call the other module's service" rule for this one read-only query. Asking `AccountService` for every transaction ID on an account would grow without limit. Cost if wrong: a later change to `account_entries` must also update one query, which a test covers.
- **Icon validation.** The server checks the icon name's shape, not the list, so the list lives only in the app. Cost if wrong: a hand-made request could store an unknown icon, which the app draws as `more`.
- **Restoring a category whose name is now taken** gives 409 `name_taken` with category wording. It doesn't rename it like a reopened account, because a category holds no money that could vanish. Cost if wrong: one extra rename.
- **Default From and To.**
  - Move money starts with From as the first open account that isn't a credit card, and To as the first other open account.
  - Pay card bill fixes To as the card and uses the same rule for From.
  - Cost if wrong: one extra tap.
- **The results button** reads "Show 1 result" or "Show N results". At 0 it reads "No results" and is disabled. Cost if wrong: none.

## Review Focus

1. **A search containing `%` or `_`** (such as "50%"). Expected: it matches only those characters, not everything. Test: `searchTreatsWildcardsAsText` (Task 2).
2. **Editing a transfer onto the same account for both sides, or turning it into an expense.** Expected: 400 on `toAccountId` or `type`, and the saved transfer and its entries are unchanged. Test: `aTransferStaysATransfer` (Task 1).
3. **A filtered page whose day continues on the next page.** Expected: the day total counts only matching transactions, over the whole day. Test: `dayTotalsFollowTheFilters` (Task 2).
4. **Two open categories whose names differ only in case**, by create, rename or restore. Expected: refused every way, never a 500. Test: `namesAreUniqueIgnoringCase` (Task 3).
5. **Move money with fewer than two open accounts.** Expected: the screen says "Add another account first." and offers Add account, never a form that can't be saved. Test: `moveMoneyNeedsTwoAccounts` (Task 4).

---

### Task 1: Transfers on the server

**Files:**
- Modify: `backend/src/main/java/app/spendly/transaction/{TransactionController.java, TransactionService.java}`
- Modify: `backend/src/main/java/app/spendly/account/AccountService.java`
- Test: `backend/src/test/java/app/spendly/transaction/TransferTest.java`

**Interfaces:**
- Consumes: `AccountService.replaceEntries` and `requireUsable`; the 6a create, update and delete flow.
- Produces:
  - `TransactionRequest` gains `UUID fromAccountId` and `UUID toAccountId`. `categoryId` and `accountId` lose `@NotNull`, and `type` accepts `transfer`.
  - `TransactionView` gains `fromAccountId` and `toAccountId`. For a transfer, `categoryId` and `accountId` are null. For income and expenses, the two new fields are null.
  - `TransactionService.Details` gains `fromAccountId` and `toAccountId`.
  - `AccountService.entriesOf(Collection<UUID> transactionIds) -> Map<UUID, List<EntryLine>>` replaces `accountsOfEntries` and `accountOfEntry`.
  - The view reads the account of income and expenses from the single line. For a transfer, From is the negative line and To the positive one.

- [ ] **Step 1: Write the failing tests** in `TransferTest extends TransactionTestSupport`:
  - `aTransferMovesMoneyBetweenTwoAccounts`: Savings opens at 10,000.00 and Cash at 500.00. Moving 2,000.00 gives 201 with both IDs and a null `categoryId`, and the balances become 8,000.00 and 2,500.00.
  - `aTransferIsNeverSpending`: an expense of 250 and a transfer of 2,000 on the same day give that day `spending: "250.00"` and `income: "0.00"`.
  - `aTransferNeedsTwoDifferentAccounts`: the same From and To gives 400 on `toAccountId`, and a missing From gives 400 on `fromAccountId`.
  - `aTransferHasNoCategory`: sending a `categoryId` gives 400 on `categoryId`.
  - `anExpenseStillNeedsACategoryAndAccount`: missing either gives 400 on that field.
  - `aTransferStaysATransfer`: editing it to `expense` gives 400 on `type`, and editing it with the same From and To gives 400 on `toAccountId`. After both, the GET shows the original, and both balances are unchanged.
  - `editingATransferMovesItsEntries`: changing To from Cash to Wallet puts Cash back to 500.00 and gives Wallet +2,000.00.
  - `deletingATransferPutsBothBalancesBack`
  - `aTransferToAnArchivedAccountReopensIt`: `reopenedAccounts` names it.
  - `transfersUseOnlyYourOwnAccounts`: user B naming A's account as From or To gets 400 on that field.
- [ ] **Step 2: Run them and see them fail.** Run `./mvnw -q test -Dtest=TransferTest`. Expected: FAIL (400 on `type`).
- [ ] **Step 3: Implement.**
  - `check` branches on the type.
  - Expense and income need a category and account, as before.
  - A transfer needs no category, both accounts, and different accounts ("Choose two different accounts.").
  - `update` refuses a change into or out of `transfer` with `FieldProblem("type", "A transfer stays a transfer. Delete it and record it again instead.")`.
  - `lines` returns two lines for a transfer.
  - `page` and `get` use `entriesOf`.
- [ ] **Step 4: Run** `./mvnw -q verify`. Expected: all pass, including the 121 from 6a.
- [ ] **Step 5: Commit** with the message `feat: move money between your own accounts`.

### Task 2: Search, filters, sorting and count on the server

**Files:**
- Create: `backend/src/main/java/app/spendly/transaction/{TransactionQuery.java, TransactionSearch.java}`
- Modify: `backend/src/main/java/app/spendly/transaction/{TransactionController.java, TransactionService.java, TransactionRepository.java}`
- Test: `backend/src/test/java/app/spendly/transaction/TransactionSearchTest.java`

**Interfaces:**
- Consumes: Task 1's view.
- Produces:
  - **`record TransactionQuery`**
    - Fields: `LocalDate from, LocalDate to, String type, List<UUID> categoryIds, UUID accountId, BigDecimal amountFrom, BigDecimal amountTo, String search, String sort`.
    - `static TransactionQuery of(Map<String, List<String>> params)` throws `FieldProblem` on the bad field when:
      - a date isn't valid;
      - `type` isn't `expense`, `income` or `transfer`;
      - an amount isn't up to 9 digits and 2 decimals;
      - `sort` isn't one of the four;
      - `from` is after `to`;
      - `amountFrom` is above `amountTo`.
    - A malformed `categoryId` or `accountId` is 400 on that field.
    - `search` is trimmed, at most 100 characters, and blank becomes null.
    - `Optional<BigDecimal> searchAmount()` drops `₹`, commas and spaces, then accepts `^\d{1,9}(\.\d{1,2})?$`.
  - **`TransactionSearch`**, a `@Component` with `NamedParameterJdbcTemplate`:
    - `List<UUID> ids(UUID userId, TransactionQuery q, int page, int size)` returns up to size+1 IDs in sort order.
    - `List<DayTotal> totalsOn(UUID userId, TransactionQuery q, Collection<LocalDate> dates)`
    - `long count(UUID userId, TransactionQuery q)`
    - All three share one private `where(...)`: the user, not deleted, and each filter set.
    - Search is `merchant ilike :p or description ilike :p or notes ilike :p`, with `:p` escaped (`\` → `\\`, `%` → `\%`, `_` → `\_`), wrapped in `%`. It also matches `or amount = :a` when `searchAmount` is present.
    - The account filter is `exists (select 1 from account_entries e where e.transaction_id = t.id and e.account_id = :account)`.
    - Sort orders:
      - newest: `local_date desc, occurred_at desc, id desc`
      - oldest: `local_date, occurred_at, id`
      - largest: `amount desc, local_date desc, occurred_at desc, id desc`
      - smallest: `amount, local_date desc, occurred_at desc, id desc`
  - **The page.** `GET /transactions` takes those parameters plus `page` and `size`. It loads the IDs' entities with `findAllById`, then keeps the order of the ID list. `dayTotals` is empty for `largest` and `smallest`.
  - **The count.** `GET /transactions/count` takes the same filters and returns `{count}`.
  - `TransactionRepository.totalsOn` and the derived page method are removed, now that they're unused.

- [ ] **Step 1: Write the failing tests** in `TransactionSearchTest`, using 8 seeded transactions across three days, two accounts, a transfer and income:
  - `searchMatchesMerchantDescriptionAndNotesIgnoringCase`: "café" finds "Corner Café"; "BIRTHDAY" finds a note "birthday cake".
  - `searchMatchesAnExactAmount`: "₹1,250.50" and "1250.5" find the 1,250.50 expense and nothing else. "250" finds 250.00 but not 1,250.50.
  - `searchTreatsWildcardsAsText`: "50%" finds only the note "50% off". "_" finds nothing.
  - `eachFilterAlone`: one assertion each for the date range, type `transfer`, two categories, an account (including the transfer that touches it), and amount from and to.
  - `filtersTogether`: expenses on Cash from 100 to 500 in December.
  - `sortsByAmountWithoutDayTotals`: `largest` gives amounts in descending order and `dayTotals: []`. `oldest` gives the first-dated transaction first.
  - `dayTotalsFollowTheFilters`: with `size=1` and `categoryId=Food` on a day with Food 250 and Transport 40, the day's spending is `"250.00"`.
  - `theCountMatchesTheList`: for three different filter sets, `count` equals the number of items across all pages.
  - `searchAndCountAreIsolated`: user B searching A's merchant gets 0 items and `count: 0`, and B filtering by A's account ID gets 0.
  - `badFiltersAreRefusedByName`: `type=refund` → 400 on `type`; `amountFrom=abc` → 400 on `amountFrom`; `from` after `to` → 400 on `to`; `sort=random` → 400 on `sort`.
- [ ] **Step 2: Run them and see them fail.** Run `./mvnw -q test -Dtest=TransactionSearchTest`. Expected: FAIL (the filters are ignored, and 404 on `/count`).
- [ ] **Step 3: Implement** `TransactionQuery`, then `TransactionSearch`, then switch `TransactionService.page` to use them, then add `count`.
- [ ] **Step 4: Run** `./mvnw -q verify`. Expected: all pass, including `TransactionTest`'s paging and day-total tests from 6a.
- [ ] **Step 5: Commit** with the message `feat: search, filter and sort History`.

### Task 3: Managing categories on the server

**Files:**
- Modify: `backend/src/main/java/app/spendly/category/{Category.java, CategoryRepository.java, CategoryService.java, CategoryController.java}`
- Modify: `backend/src/main/java/app/spendly/common/ApiProblem.java`
- Test: `backend/src/test/java/app/spendly/category/CategoryManageTest.java`

**Interfaces:**
- Produces:
  - **Create.** `POST /api/v1/categories` takes `{kind, name, icon, colour}` and returns 201 with a `CategoryView`. The new category goes at `position` = the kind's highest position + 1.
  - **Edit.** `PUT /api/v1/categories/{id}` takes `{name, icon, colour, version}` and returns 200 with the view. A stale version gives 409 `conflict`, and a missing version gives 400 on `version`.
  - **Archive and restore.** `POST /api/v1/categories/{id}/archive` and `/restore` return 200 with the view. Repeating either is safe.
  - **Fallback.** Archiving a fallback category gives `ApiProblem.CANNOT_ARCHIVE_CATEGORY`: code `cannot_archive`, title "The Other category stays", detail "Quick add always needs somewhere to go. You can rename it."
  - **Restoring onto a taken name** gives `ApiProblem.CATEGORY_NAME_TAKEN`: code `name_taken`, title "You already have a category with this name", detail "Rename the other category first, then try again."
  - **A name clash on create or edit** gives `FieldProblem("name", "You already have a category called this. Choose another name.")`.
  - **A race** on the unique index gives a `DataIntegrityViolationException`, which the service turns into that same field problem.
  - **Not found.** Another user's or a malformed ID is 404.
  - **Entity methods.** `Category(UUID userId, String kind, String name, String icon, String colour, int position, Instant now)`, `change(name, icon, colour, now)`, `archive(now)` and `restore(now)`.

- [ ] **Step 1: Write the failing tests** in `CategoryManageTest`:
  - `aNewCategoryGoesAtTheEndOfItsKind`: creating "Pets" as an expense gives position 15 and `fallback: false`. The list then shows it last among expenses.
  - `namesAreUniqueIgnoringCase`, which checks four cases:
    - creating "food" → 400 on `name`;
    - renaming Groceries to "FOOD" → 400 on `name`;
    - archiving Pets, creating a new "pets", then restoring the first → 409 `name_taken`;
    - an income category may be named "Food".
  - `nameIconAndColourAreChecked`, with each case → 400 on its field:
    - a blank name or a 31-character name → `name`;
    - an icon of `Food!` → `icon`;
    - a colour of `pink` → `colour`;
    - a kind of `transfer` → `kind`.
  - `editingChangesNameIconAndColourButNotKind`: sending `kind` in the PUT changes nothing. A stale version gives 409.
  - `archivingHidesItFromPickersButPastTransactionsKeepIt`: an expense with an archived category still has its `categoryId`. The default list leaves the category out, and `includeArchived=true` shows it with `archived: true`. A new expense can still use it (spec: queued entries).
  - `theOtherCategoriesCantBeArchived`: 409 with `code: "cannot_archive"` and the category title.
  - `categoriesAreIsolatedForEveryAction`: user B's PUT, archive and restore on A's category give 404, and A's category is unchanged.
- [ ] **Step 2: Run them and see them fail.** Run `./mvnw -q test -Dtest=CategoryManageTest`. Expected: FAIL (405 or 404).
- [ ] **Step 3: Implement** in the `account` module's style: a package-private controller, the user from the token, and `@Valid` records. Add `CategoryRepository.openNameTaken(userId, kind, name, exceptId)` as a case-insensitive JPQL `exists`.
- [ ] **Step 4: Run** `./mvnw -q verify`. Expected: all pass.
- [ ] **Step 5: Commit** with the message `feat: add, edit and archive categories`.

### Task 4: Move money and Pay card bill in the app

**Files:**
- Create: `mobile/src/money/paise.js`
- Create: `mobile/src/transactions/TransferForm.js`
- Create: `mobile/app/move-money.js`
- Modify: `mobile/app/accounts.js`, `mobile/app/account/[id].js`, `mobile/app/transaction/[id].js`
- Modify: `mobile/src/transactions/TransactionRow.js`, `mobile/app/(tabs)/history.js`, `mobile/src/components/Icon.js`
- Test: `mobile/test/move-money.test.js`, `mobile/test/money-layer.test.js` (paise), `mobile/test/history.test.js` (transfer row)

**Interfaces:**
- Consumes: `transactionsApi.create`, `update` and `remove`; `afterMoneyChange`; `reopenedNote`; `useAccounts`; `PickerField`, `WhenField`, `TextField` and `ConfirmSheet`; the toast; and the `OFFLINE` wording pattern from `transaction/[id].js`.
- Produces:
  - **`paise.js`.** `toPaise(text) -> bigint`, `fromPaise(bigint) -> string` (always 2 decimals with a leading `-` for negatives), and `addRupees(a, b) -> string`. No JavaScript numbers anywhere.
  - **`TransferForm`.** `TransferForm({ initial, accounts, bill, onSave, onDelete, busy, problem })` holds the amount, From, To and When, and shows "Balances afterwards".
    - Each row shows the account name, "was ₹X" and the new balance, using `addRupees`.
    - When the transfer is being edited, the new balance first takes back the saved transfer's own effect.
    - The note under the button is "This isn’t counted as spending.", or the card bill note when `bill`.
  - **`/move-money`.** It takes the params `?to=<accountId>&bill=1`.
    - Its title and button are "Move money" with "Move ₹2,000" (just "Move money" until an amount is typed), or "Pay card bill" with "Record payment".
    - With fewer than two open accounts it shows "Add another account first." and an Add account button.
    - Offline, it shows "You’re offline. Moving money needs a connection." and keeps what was typed.
    - On success it shows the toast "Moved" (or "Payment recorded"), plus `reopenedNote`, and goes back.
  - **Entry points.**
    - The Accounts screen gets a "Move money" button.
    - A credit card's account screen gets "Pay card bill" → `/move-money?to=<id>&bill=1`.
    - `transaction/[id].js` renders `TransferForm` for a transfer, with the heading "Edit transfer", "Save changes" and "Delete transfer" (confirm: "Delete this transfer?").
  - **History rows.**
    - `TransactionRow` shows a transfer as "Savings → Cash", with "Transfer" underneath and the `transfer` icon (new, two arrows).
    - The amount has no sign and no income colour.
    - The screen reader label is "Savings to Cash, transfer, ₹2,000".

- [ ] **Step 1: Write the failing tests.**
  - **In `money-layer.test.js`:**
    - `addRupees('86300.00', '-2000.00') === '84300.00'`
    - `addRupees('-6000.00', '6000.00') === '0.00'`
    - `addRupees('0.10', '0.20') === '0.30'`
  - **In `move-money.test.js`:**
    - `movesMoneyAndShowsBalancesAfterwards`: Savings 86,300 and Cash 2,450, typing 2000 shows "was ₹86,300", "₹84,300", "was ₹2,450", "₹4,450" and the button "Move ₹2,000". The POST body has `type: 'transfer'`, both account IDs, `amount: '2000.00'`, no `categoryId`, and a UUID `id`.
    - `payCardBillStartsWithTheCard`: `?to=card1&bill=1` shows the "Pay card bill" heading, To set to the card, the "Record payment" button, and the card bill note.
    - `refusesTheSameAccountTwice`: shows "Choose two different accounts." and sends no request.
    - `moveMoneyNeedsTwoAccounts`
    - `offlineKeepsWhatWasTyped`
    - `editingATransferUsesTheSameForm`: `/transaction/t9` for a transfer shows "Edit transfer" and Balances afterwards that leave the saved transfer out. Saving sends PUT with the version. "Delete transfer" asks first.
  - **In `history.test.js`:** `showsATransferAsFromToTo`: the row reads "Savings → Cash" and "Transfer", and its label has "transfer".
- [ ] **Step 2: Run them and see them fail.** Run `npm test -w mobile -- move-money money-layer history` from `Z:\Spendly`. Expected: FAIL.
- [ ] **Step 3: Implement** `paise.js`, `TransferForm`, the screen, the entry points and the row.
- [ ] **Step 4: Run** `npm test -w mobile`. Expected: all pass (140 + the new ones).
- [ ] **Step 5: Commit** with the message `feat: move money and pay card bills in the app`.

### Task 5: Search, filters and sorting in History

**Files:**
- Create: `mobile/src/transactions/filters.js`
- Create: `mobile/app/history-filters.js`
- Modify: `mobile/app/_layout.js` (the provider), `mobile/app/(tabs)/history.js`, `mobile/src/api/transactions.js`, `mobile/src/transactions/TransactionRow.js`
- Test: `mobile/test/history-filters.test.js`, `mobile/test/api.test.js`

**Interfaces:**
- Consumes: Task 2's parameters and `/count`.
- Produces:
  - **`filters.js`:**
    - `NO_FILTERS = { search: '', dates: 'all', from: null, to: null, type: 'all', categoryIds: [], accountId: null, amountFrom: '', amountTo: '', sort: 'newest' }`.
    - `dates` is one of `all`, `thisMonth`, `lastMonth` or `custom`.
    - `filterParams(filters, today) -> object` omits empty values and turns `dates` into `from` and `to` in the device zone.
    - `activeCount(filters) -> number` doesn't count search or sort.
    - `HistoryFiltersProvider` and `useHistoryFilters() -> [filters, setFilters]`.
  - **API.**
    - `transactionsApi.page(page, params)`
    - `transactionsApi.count(params) -> {count}`
    - `useTransactionPages(params)`, with the params in its query key
    - `useTransactionCount(params, { enabled })`
  - **History.**
    - A search box ("Search name, note or amount") applies 300 ms after typing stops.
    - It also has a "Filters" button, or "Filters, 2" when two are active, which opens `/history-filters`.
    - Sorted by amount, it shows one flat list, and each row's note ends with the date (`TransactionRow` gets `showDate`).
    - With no results while searching or filtering, it shows "No matches" with "Nothing matches “birthday cake”." or "Nothing matches these filters.".
    - The empty state's button is "Search all dates" when a date filter is on (it clears just the dates). Otherwise it's "Clear filters".
  - **The Filters screen.**
    - It edits a draft and shows a top bar with Clear, Filters and Close.
    - Fields:
      - Date chips: All dates, This month, Last month, Choose dates (Choose dates shows two date fields).
      - Type chips: All, Expenses, Income, Transfers.
      - A Category picker allowing several.
      - An Account picker.
      - Amount from and to.
      - Sort by: Newest first, Oldest first, Largest first, Smallest first.
    - The button is "Show N results" from `useTransactionCount(draft)`, and it applies the draft. Close leaves without applying.

- [ ] **Step 1: Write the failing tests.**
  - **In `api.test.js`:**
    - `filterParams` for "this month" on 2026-12-31 gives `from: '2026-12-01'`, `to: '2026-12-31'`.
    - "last month" gives November.
    - The defaults give `{ sort: 'newest' }` only.
  - **In `history-filters.test.js`:**
    - `searchingSendsTheWordAfterAPause`: the GET has `search: 'café'`.
    - `filtersShowTheCountAndApplyOnTap`: choosing Transfers shows "Show 3 results" from the mocked count, and tapping it reloads History with `type: 'transfer'`.
    - `closeDiscardsTheDraft`
    - `clearResetsEveryFilter`
    - `noMatchesOffersSearchAllDates`: with "This month" on and no results, tapping "Search all dates" sends a request with no `from` or `to`.
    - `largestFirstIsOneFlatList`: there are no day headers, and the rows show their dates.
    - `theButtonSaysNoResultsAtZero`: it's disabled.
- [ ] **Step 2: Run them and see them fail.** Run `npm test -w mobile -- history-filters api`. Expected: FAIL.
- [ ] **Step 3: Implement** the filters module, the API changes, History and the Filters screen.
- [ ] **Step 4: Run** `npm test -w mobile`. Expected: all pass, including 6a's `history.test.js`.
- [ ] **Step 5: Commit** with the message `feat: search, filter and sort History in the app`.

### Task 6: Categories screens, and the 6b docs

**Files:**
- Create: `mobile/src/transactions/categoryIcons.js`, `mobile/src/transactions/CategoryForm.js`
- Create: `mobile/app/categories.js`, `mobile/app/category/[id].js`, `mobile/app/category-new.js`
- Modify: `mobile/app/settings.js`, `mobile/src/api/categories.js`, `mobile/src/components/Icon.js`
- Modify: `docs/progress.md`
- Test: `mobile/test/categories-screens.test.js`

**Interfaces:**
- Consumes: Task 3's endpoints; `Choices`, `TextField`, `ListRow`, `IconTile`, `categoryColors` from `@spendly/design`, and the toast.
- Produces:
  - **`CATEGORY_ICONS`.** The 20 icons the defaults use, plus four new drawings in the existing style, for 24 in all: `coffee`, `pets`, `phone`, `fitness`.
  - **API.** `categoriesApi.create`, `update(id, body)`, `archive(id)`, `restore(id)`, and `useCategories({ includeArchived })`. Each mutation invalidates `CATEGORIES_KEY`.
  - **Categories screen.** It's opened from a "Categories" row in Settings. It has:
    - the title "Categories" with "Add";
    - Expense and Income choices;
    - the open categories in position order, as rows with their icon;
    - an "Archived" list below when there are any.
  - **`CategoryForm`.** It holds Name, Icon (24 choice buttons labelled by name, pressed state) and Colour (6 swatches labelled by colour name).
  - **The new-category screen (`category-new`)** has the heading "Add a category" and the button "Add category". The kind comes from the list's current choice.
  - **The edit screen (`category/[id]`):**
    - It has the heading "Edit category" and the button "Save changes".
    - An open category also shows "Archive category" with "Past expenses keep this category.".
    - A fallback category shows no Archive button, but the note "Quick add always needs an Other category. You can rename it."
    - An archived category shows "Restore category".
    - A 409 `conflict` reloads and says "This changed somewhere else. We’ve loaded the latest version.".
    - Field problems show under their field.

- [ ] **Step 1: Write the failing tests** in `categories-screens.test.js`:
  - `listsCategoriesByKind`: switching to Income shows Salary and hides Food.
  - `addsACategory`: the POST has `{kind: 'expense', name: 'Pets', icon: 'pets', colour: 'teal'}`, and the screen goes back to the list.
  - `editsAndShowsANameClashUnderTheField`
  - `archivesWithTheNoteAndHidesFromQuickAdd`: after archiving, the Add tab's More picker no longer offers it.
  - `otherCannotBeArchived`: no Archive button, and the note shows.
  - `restoresAnArchivedCategory`
  - `iconsAndColoursAreNamedForScreenReaders`: the `coffee` button has the label "coffee" and is pressed when chosen.
- [ ] **Step 2: Run them and see them fail.** Run `npm test -w mobile -- categories-screens`. Expected: FAIL.
- [ ] **Step 3: Implement** the screens. Then update `docs/progress.md`: the "Phase 6b so far" status with the test counts, the next task (the 6b phone check, then 6c), and remove "Transfers, search… come in 6b" from tech debt.
- [ ] **Step 4: Run every check.**
  - `./mvnw -q verify` in `backend`
  - `npm test -w mobile`
  - `npm test -w design`
  - `npx expo-doctor` in `mobile`
  - Expected: all pass.
  - Then open the web preview at 390×844. Check Move money, Pay card bill, a transfer in History, a search, the Filters screen and Edit category against `manage.html` and `states.html`.
- [ ] **Step 5: Commit** with the message `feat: manage categories in the app`.

### Phone check (owner)

Move money and pay a card bill, and check that neither shows in a day's spending. Then search History, filter it and sort it by largest. Finally, add a category, use it in quick add, and archive it.
