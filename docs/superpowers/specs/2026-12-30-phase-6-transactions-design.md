# Spendly: Phase 6 design, transactions

Status: approved by the owner on 30 December 2026
Date: 30 December 2026
Builds on: [Phase 1 design](2026-12-26-spendly-phase-1-design.md) (sections 4, 6, 7, 8 and 9), [Phase 2 screens](../../../design/screens/) (`manage.html`, `states.html`, `parts.js`), [Phase 5 design](2026-12-26-phase-5-sign-in-and-accounts-design.md)

## 1. Intent

Phase 6 is where Spendly starts recording money. A person types an amount, taps a category and the expense is saved: the fastest logging the owner chose as Spendly's main strength. They can also record income, move money between their own accounts, pay a card bill, find and fix anything they've recorded, and keep adding expenses with no connection.

**Done when** (Phase 1 roadmap): entries made in flight mode sync exactly once.

## 2. Goals

- Quick add: type an amount, tap a category, saved. Optional detail (merchant, description, how it was paid, when, notes) behind "More", where a Save button replaces tap-to-save **(Phase 2 mockups)**.
- Income as well as expenses, from the same screen.
- Default categories for everyone, including people who registered in Phase 5, plus their own with an icon and colour; rename and archive.
- Transfers between the person's own accounts, including card bill payments, never counted as spending.
- History: every transaction, newest first, grouped by day; details, edit, delete; search, filters and sorting.
- Account balances follow the money rules (Phase 1, section 7): opening balance plus entries from the opening date onwards.
- With no connection, new income and expenses still save on the phone and upload later, exactly once.
- Every new endpoint has a test proving a second user can't reach the first user's data.

## 3. Not in this phase

- The live Home screen: spending against budget, category totals, recent items, month picker (Phase 7). Home's total balance already moves in 6a because accounts already calculate it.
- Budgets, insights and CSV export (Phase 8).
- Recurring payments, receipts, tags, subcategories, a refund link to the original expense (Next update, Phase 1).
- Changing older entries offline, and transfers offline (Phase 1, section 6: both need a connection).
- The web app (Phase 9).

### What would make this a failure

- An expense recorded twice, or lost, because of a bad connection.
- A transfer counted as spending or income.
- A balance that doesn't match opening balance plus entries, or money vanishing from the total because an account is archived.
- Any way for one user to see, change or link to another user's category, transaction or account.
- An amount, merchant or note in a log (Phase 1, section 9).
- Quick add being slower than today's preview: more taps, a form to finish, or the categories hidden by the keyboard.

## 4. Approaches considered

### Storing money

1. **A transaction with signed entries against accounts. Chosen (Phase 1, money rules).** Income and expenses make one entry, transfers two that add up to zero. Balances are always summed from entries, never stored.
2. A balance column on each account, updated on every save. Fast to read, but breaks rule 3 and drifts when an update is missed.
3. A transfer as two linked transactions. Can get out of step, and every report must remember to leave both halves out.

### When the offline queue is built

1. **Last, in 6c. Chosen (owner, 30 December 2026).** Saving online is built and tested first; the queue then slots in underneath it. Until 6c, saving with no connection shows an error.
2. First, inside 6a. Offline from day one, but 6a becomes much larger and a failed save is harder to trace.

### Making "exactly once" possible

1. **The phone creates each transaction's ID, and the server returns the saved record when it sees that ID again (call).** Built into the server in 6a, so 6c only adds the phone side, and the server half of "exactly once" is tested before the queue exists.
2. A separate "request key" header. Same effect, but one more thing to store and match.

### Order of work

**Three pull requests (owner), each ending with a check on the owner's phone:**

- **6a:** categories, quick add while online, History with details, edit and delete.
- **6b:** transfers and card bill payments; search, filters and sorting in History; category management screens.
- **6c:** the offline queue, the offline view of cached data, and the flight-mode test.

## 5. Backend

New modules `category` and `transaction` in `app.spendly`. As before, a module calls another module's service, never its repository. `account` gains entries in its balance; `user` copies the default categories at registration.

### Database

**Flyway V6: categories.**

| Table | Columns | Rules |
|---|---|---|
| `categories` | id, user_id, kind (`expense`, `income`), name, icon, colour, position, fallback, archived_at, version, created_at, updated_at | Unique (user_id, id). Name 1 to 30 characters, unique per person and kind among open categories, ignoring case. `fallback` marks the two "Other" categories, which can't be archived **(call, like the Cash account: quick add always has somewhere to go)** |

V6 also copies the default list to every existing user, like V5 did for Cash. Registration copies it for new users.

**Flyway V7: transactions and entries.**

| Table | Columns | Rules |
|---|---|---|
| `transactions` | id, user_id, type (`expense`, `income`, `transfer`), amount NUMERIC(19,2), category_id, occurred_at, local_date, time_zone, merchant, description, payment_method, notes, version, deleted_at, created_at, updated_at | Amount above zero. Category required for income and expenses, empty for transfers, and its kind must match the type. (user_id, category_id) references categories, so a category can't be someone else's. Unique (user_id, id) |
| `account_entries` | id, user_id, transaction_id, account_id, amount NUMERIC(19,2), local_date | Amount never zero. One row per transaction and account. (user_id, transaction_id) and (user_id, account_id) reference their tables, so the database itself refuses a link to another user's account. `local_date` is copied from the transaction so the balance needs no join |

Indexes: transactions by (user_id, local_date desc, occurred_at desc) where not deleted; entries by (account_id, local_date). Others only when a measured query needs them (Phase 1, section 8).

Field limits **(call)**: merchant 60 characters, description 100, notes 500. Payment method is one of `upi`, `cash`, `debit_card`, `credit_card`, `neft`, `imps`, `rtgs`, `other`, or empty. Amounts are at most 9 digits before the point and 2 after, the same limit quick add already types (up to ₹99,99,99,999.99), to catch slips of the finger.

### Endpoints

All under `/api/v1`, logged in, user from the access token, another user's record is 404 (Phase 1, section 6). Money is text; amounts sent as JSON numbers are refused with `validation`, which Phase 3 left for this phase.

| Method and path | PR | Does |
|---|---|---|
| `GET /categories` | 6a | The person's categories by kind and position, archived ones only with `?includeArchived=true`. Each carries `recentUses`, its count over the last 90 days, so quick add can show the most used first |
| `POST /categories` | 6b | `{kind, name, icon, colour}` |
| `PUT /categories/{id}` | 6b | Name, icon and colour, plus `version`. Kind can't change |
| `POST /categories/{id}/archive`, `/restore` | 6b | Archived categories leave pickers; past transactions keep them. Fallback categories get 409 `cannot_archive` |
| `POST /transactions` | 6a; transfers 6b | Create. Body below. 201 with the saved transaction |
| `GET /transactions` | 6a; filters 6b | Paged, newest first. Each page also carries `dayTotals`: for each day on the page, that day's income and spending over all matching transactions, so a day split across pages still shows the right total |
| `GET /transactions/count` | 6b | The same filters, returning only the count, for the "Show 23 results" button |
| `GET /transactions/{id}` | 6a | One transaction with its entries. A deleted one gives 410 `transaction_deleted` |
| `PUT /transactions/{id}` | 6a | Every field the create allows except `id` and `type`, plus `version`. Expense and income can swap; a transfer stays a transfer **(call)**. A stale version gets 409. A deleted transaction gives 410 `transaction_deleted` **(call)** |
| `DELETE /transactions/{id}` | 6a | Soft deletes it and removes its entries in one database transaction. 200 with `reopenedAccounts`, also when it was already deleted, so repeating a delete is safe |

**Create body:** `{id, type, amount, occurredAt, localDate, timeZone, merchant?, description?, paymentMethod?, notes?}` plus `categoryId` and `accountId` for income and expenses, or `fromAccountId` and `toAccountId` for transfers. The phone sends its own time zone and local date (Phase 1, section 7).

**Repeated ID (the server half of "exactly once"):**

- Same ID, same user, not deleted: 200 with the record already saved, unchanged, even if the body differs. The first save wins.
- Same ID, same user, deleted: 410 `transaction_deleted`. The phone drops its copy and never recreates it (Phase 1, section 6).
- Same ID belonging to another user: 409 `conflict`, which says nothing about the other record.

### Rules

- **Entries:** an expense makes one negative entry on its account, income one positive entry, a transfer −amount on From and +amount on To. From and To must differ. Creating, editing or deleting a transaction rewrites its entries in the same database transaction (rule 5).
- **Balance:** `AccountService.balanceOf` becomes opening balance plus the sum of the account's entries dated on or after its opening date. Account lists sum all balances in one query, not one per account.
- **Dates:** the local date can't be after tomorrow in UTC+14, the furthest time zone ahead, so the server never refuses a date that is today somewhere **(call; the phone checks its own date)**. No lower limit.
- **Before the opening date:** allowed. The entry counts in spending but not in today's balance (rule 3). The app says so on the screen; the server needs nothing extra.
- **Archived account:** a transaction may still use one. After any create, edit or delete, every archived account the transaction touched before or after the change reopens if its balance is now not zero, so money never disappears from the total (Phase 1, section 7: "if a later change makes the balance non-zero"). An entry dated before the account's opening date leaves the balance at zero, so that account stays archived **(call)**. Create, edit and delete responses all list `reopenedAccounts` so the app can say so. If an open account has since taken its name, the reopened one gets " (restored)" added **(call)**.
- **Archived category:** a transaction can still use it, because a queued entry may have been made before it was archived (Phase 1, section 6).
- **Search (6b):** a word matches merchant, description or notes, ignoring case. If it reads as an amount, such as `250` or `₹1,250.50`, it also matches that exact amount.
- **Filters (6b):** date range, type (all, expenses, income, transfers), categories (several), account, amount from and to. **Sorting (6b):** newest, oldest, largest, smallest. Sorted by amount, History is one flat list with the date on each row, no day headers, and `dayTotals` is left out **(call)**.
- **Logs:** the request log already records only method, path, status and time. No new log line may include an amount, merchant, description or note; a test proves it.
- **New error codes:** `transaction_deleted` (410), and `cannot_archive` now also covers fallback categories, with its own wording.

### Default categories

Phase 1 section 4's list, in that order, each with an icon and one of the six category colours from `design/src/colors.js`:

- **Expense:** Food and Dining (Food), Groceries, Transportation (Transport), Fuel, Shopping, Entertainment, Healthcare (Health), Education, Rent, Utilities (Bills), Travel, Subscriptions, Personal Care, Investments, Other.
- **Income:** Salary, Freelancing, Business, Interest, Investments, Gifts, Other.

The short label in brackets is the stored name **(call)**: it's what the mockups show on tiles and rows, and the person can rename it.

## 6. Phone app

Screens follow `design/screens/manage.html`, `states.html` and the `quickAdd` mockup in `parts.js`. Wording follows the Phase 2 voice.

### 6a

- **Quick add (the Add tab):**
  - Top bar: Cancel, the Expense / Income switch, More.
  - The amount box, using the phone's own number keyboard. It opens focused, as today's preview does.
  - Two chips below it: the account, then "Today". The account is the last one used on this phone, or Cash **(call)**. Tapping either opens its picker.
  - "Tap a category to save", then the seven most used categories of that kind and More, which opens the full list. Most used comes from `recentUses`, with ties broken by default order. These stay visible above the keyboard (owner, 26 December 2026).
  - Tapping a category with no valid amount shakes the amount box and says "Type an amount first". It never saves ₹0.
  - **More** opens detail: category and account pickers, merchant, description, paid by, when (date and time), notes, and a "Save expense" or "Save income" button. With detail open, tapping a category only chooses it (mockup note: nothing is saved by accident).
  - After a save: the amount clears, and "Saved · Undo" shows for about 5 seconds **(call)**. Undo deletes it. Undo pressed while the save is still on its way waits for the save, then deletes.
  - A save that fails online-only (no connection in 6a) keeps everything typed and says "You're offline. Try again when you're connected." Phase 6c replaces this.
- **History tab:** grouped by day, newest first. Each day header shows its spending total. Rows show the category icon, merchant or else the category name, "Category, Account" underneath, and the amount. Income is marked as income in words and colour, never colour alone. Pages load as the person scrolls. The empty state is the mockup's "Nothing here yet".
- **Transaction details and Edit:** the "Edit expense" mockup: amount, merchant, category, account, when, and the fields from More. It shows the notice "This is from before your starting balance, so today's balance won't change" when the date is before the account's opening date. "Delete expense" asks once, then deletes.
- **Account screens** already show balances, which now move. When `reopenedAccounts` isn't empty, a notice says which account reopened and why.

### 6b

- **Move money** from the Accounts screen, and **Pay card bill** on a credit card's screen: the mockups' From, To, When, and "Balances afterwards" with each account's balance before and after. Notes: "This isn't counted as spending." and, for card bills, "Records a payment you've made. Your card purchases are already counted." They need a connection, and say so when there isn't one.
- **Transfers in History:** shown as "Savings → Cash", left out of the day's spending total.
- **Search and filters:** the mockup's search box and filters screen, with "Show N results" from `/transactions/count`. No results shows "No matches" with "Search all dates" (`states.html`).
- **Sort:** newest, oldest, largest, smallest.
- **Categories** from Settings: the Expense / Income list, "Add", and "Edit category" with name, about 24 ready-made icons and the six colours, and "Archive category" with "Past expenses keep this category."

### 6c: the offline queue

As Phase 1 section 6 describes, with these choices:

- **Storage:** Expo SQLite. Each queued item belongs to one user and holds the full request, its status (`waiting`, `sending`, `needs_attention`) and attempt count. Another user logging in on the phone never sees it.
- **Sending:** on app open, after each save, and when the connection returns. One item at a time, oldest first. A network or server error retries with growing waits, from a few seconds up to about 5 minutes **(call)**. An expired session refreshes and retries; if refreshing fails, the item waits and the person is asked to log in.
- **Edits and undo before upload:** change or remove the queued item. If an upload may already have succeeded, the original goes first, then the edit or delete, as Phase 1 sets out.
- **Versions:** items for one entry are sent strictly in order, each after the previous one's reply, so a queued edit always uses the version the server returned for the create or the previous edit (a repeated create returns the saved record, version included).
- **A 409 on a queued edit (call):** the reply to an earlier attempt may have been lost after it saved. The phone fetches the transaction; if the server's copy already matches the edit, the item is done. If it differs, the item goes to "Needs attention" with the phone's version in the fix sheet, and saving it uses the server's current version. An edit is never dropped silently.
- **Server refuses an item** (400 or 404): "Needs attention", with the banner and row from `states.html` and the "Fix this expense" sheet (fix and save, or delete). 410 `transaction_deleted`: the person deleted it, so the phone drops the item quietly.
- **What the person sees:** waiting items appear in History and Home's balance with "Waiting to sync" and the clock icon, and the offline banner says how many are waiting and that they're already in the totals (`states.html`). Totals add waiting items in whole paise, following the opening date rule.
- **Offline viewing:** accounts, categories and the most recent page of History are kept on the phone and shown when there's no connection. Logging out clears them but never the queue.
- **Logging out with items waiting:** the mockup's sheet, "2 expenses haven't synced", with "Sync now" as the main button and "Log out anyway" keeping them on this phone for next time.

## 7. Testing

Backend, against real PostgreSQL, written test first:

- **Isolation:** for every category and transaction endpoint, user B gets 404 for user A's records and never sees them in lists, counts or day totals. A transaction naming B's account or category is refused, and the database constraint refuses it even when the service check is skipped.
- **Money rules:** each type makes the right entries; a transfer's entries add up to zero; balances equal opening balance plus entries from the opening date; a backdated entry changes spending but not the balance; editing and deleting rewrite entries; a failed save leaves nothing behind.
- **Repeated ID:** the same create sent twice gives one transaction, and the second answer equals the first; after a delete it gives 410; another user's ID gives 409. GET and PUT on a deleted transaction give 410; a repeated DELETE gives 200.
- **Archived records:** a change that leaves an archived account's balance non-zero reopens it, including an edit that moves an expense away from it and a delete; an entry before its opening date doesn't; an archived category still accepts entries; fallback categories can't be archived.
- **Validation:** JSON-number amounts, zero and negative amounts, too many digits, a future date, a category of the wrong kind, a transfer to the same account.
- **Day totals and paging:** a day split across two pages still has the right total; transfers stay out of it.
- **Search and filters (6b):** each filter alone and together, amount search, and the count matching the list.
- **Logs:** creating and editing a transaction leaves no amount, merchant, description or note in the captured output.
- **Defaults:** a new user, and an existing Phase 5 user after V6, each have the 22 default categories.

Phone app (`jest-expo`):

- Quick add saves on a category tap with a valid amount, never with none; with More open, only the Save button saves; Undo deletes, including while the save is in flight.
- The most used seven categories appear first.
- History groups by day, shows day totals and loads the next page.
- Edit shows the before-the-opening-date notice at the right times; delete asks first.
- 6c: a queued item is sent exactly once across restarts and a dropped connection; edit and undo before and after upload; a 409 whose server copy matches is treated as done, and one that differs goes to "Needs attention"; 410 drops; a refusal becomes "Needs attention"; a second user never sees the first user's queue; logging out warns.

**Phone checks:**

- **6a:** log real expenses and income by tap-to-save and through More, edit one, delete one, undo one, and watch account balances change.
- **6b:** move money, pay a card bill, check neither shows as spending, then search and filter History.
- **6c (Done when):** turn on flight mode, add three expenses, edit one and undo another, close the app completely, reopen it, turn flight mode off, and see exactly two expenses on the server, each once.

## 8. Left to the builder

Class and component structure, the icon chosen for each default category and the ~24 custom-category icons (drawn in the existing icon style), page size, exact wording in the Phase 2 voice, the SQLite schema, how the connection is watched, and test file layout.
