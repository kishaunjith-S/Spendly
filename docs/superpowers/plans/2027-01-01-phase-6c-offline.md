# Phase 6c: saving while offline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** With no connection, a person can still add income and expenses, change or undo them, and see their accounts, categories and recent History. Everything uploads later, exactly once.

**Architecture:**
- **The queue.** A SQLite table on the phone. Each row is one request (create, update or delete) for one entry, owned by one user. Quick add always writes to the queue first and then asks the sender to run, online or not. The server half of "exactly once" (a repeated create ID returns the saved record) was built in 6a.
- **The sender.** It sends one row at a time, oldest first. Rows for the same entry go strictly in order, and each takes the version from the reply before it. Every reply maps to one outcome: done, retry later, needs attention, or dropped.
- **What the person sees.** One pure function turns the server's data plus the queue into what the screens show. Waiting entries are added to History, account balances and the total in whole paise, following the opening date rule.
- **Offline viewing.** TanStack Query's persister keeps accounts, categories and the first page of History in `expo-sqlite/kv-store`, one copy per user. NetInfo tells both the sender and TanStack Query when the connection returns.

**Tech Stack:** As in 6b, plus `expo-sqlite` ~58.0.20, `@react-native-community/netinfo` 12.0.1 (both installed with `npx expo install`), `@tanstack/react-query-persist-client` and `@tanstack/query-async-storage-persister` 5.109.0. There are no backend changes.

**Spec:** [docs/superpowers/specs/2026-12-30-phase-6-transactions-design.md](../specs/2026-12-30-phase-6-transactions-design.md) (section 6, "6c: the offline queue", and section 7), and [Phase 1 design](../specs/2026-12-26-spendly-phase-1-design.md) section 6, "Offline queue" (its table of cases is binding). Screens: `design/screens/states.html` (Offline, Needs attention, Fix or delete, Logging out with entries waiting).

## Global Constraints

- Everything in the 6a and 6b plans' Global Constraints still holds: money as text, paise as BigInt and never float, the Phase 2 voice, and the commit author and trailer.
- **The queue covers:** new income and expenses, plus edits and deletes of those same entries until the server confirms them. Transfers, and changes to entries the server already confirmed, still need a connection, with the existing messages.
- **Each queue row belongs to one user.** Every read filters by the logged-in user's ID. Logging out never deletes rows.
- **Statuses:** `waiting`, `sending`, `needs_attention`.
- **Retries:** network errors, timeouts and 5xx wait 2 s, then 4, 8 and so on, doubling up to a cap of 300 s. A successful send resets the wait.
- **Wording, exact (states.html):**
  - Row note: "Waiting to sync"
  - Banner: "You’re offline. 1 expense is waiting to sync, and it’s already in your totals."
  - Row note when refused: "Needs attention. Tap to fix"
  - Banner when refused: "1 expense needs attention."
  - Fix sheet title: "Fix this expense"
  - Logout sheet: title "2 expenses haven’t synced", body "If you log out now, they stay on this phone and sync the next time you log in here.", buttons "Sync now" and "Log out anyway"
- **Logs:** no amount, merchant, description or note in any log or console output (Phase 1, section 9).

## Rulings made while planning

- **Tests use real SQL.** The tests replace `expo-sqlite` with a small adapter over Node 24's built-in `node:sqlite` (`test/fakeSqlite.js`), so the queue's real SQL runs in jest. Cost if wrong: a SQLite difference between Node and Android would only show in the phone check.
- **Undo or edit of a row that was never attempted** changes or removes that row. Once a row has been attempted (`attempts > 0`), the change becomes a new row after it, because the upload may have succeeded (Phase 1 table). Cost if wrong: an extra request, never a duplicate.
- **A row left in `sending` when the app closed** goes back to `waiting` on the next open and is sent again. That is safe: a repeated create returns the saved record, a repeated delete returns 200, and a repeated update ends in the 409 check. Cost if wrong: none beyond one request.
- **Mixed wording.** The banner and logout sheet say "expense" or "expenses" when every row is an expense, "income" when every row is income, and "entry" or "entries" when they're mixed. Cost if wrong: wording only.
- **A 409 on a queued update** fetches the transaction. If amount, type, category, account, merchant, description, payment method, notes, localDate and occurredAt all match the edit, the row is done. If any differ, the row goes to `needs_attention`, keeping the phone's values and recording the server's version. Saving from the fix sheet sends that version. Cost if wrong: the person sees one fix sheet that wasn't strictly needed.
- **A 404 on a queued update or delete** means the server never saw the create, which can only happen if the create row was refused. The row waits behind its create, so this is `needs_attention` like any other refusal. Cost if wrong: none.
- **The fix sheet** reuses the Edit screen's fields (`QuickDetails` plus amount) in a sheet, opened from the row. It shows the refusal's first field message, or its title. Cost if wrong: layout only.
- **An expired session** (refresh refused) stops the sender. Rows stay `waiting`, and the existing login flow takes over. The next login of the same user resumes sending. Cost if wrong: none.

## Review Focus

1. **The app is killed after the server saved a create but before the reply arrived.** Expected: on reopen the row is sent again and the server returns the same record, so there is one transaction. Test: `sendsOnceAcrossARestart` (Task 2).
2. **An edit queued while the create's reply was lost.** Expected: the update uses the version from the repeated create's reply and never 0 by guesswork. Test: `editAfterLostReplyUsesTheServerVersion` (Task 2).
3. **A second person logs in on the same phone.** Expected: they see none of the first person's waiting entries, totals or cached History, and the first person's rows aren't sent with the second person's login. Test: `anotherUserNeverSeesTheQueue` (Task 5).
4. **A waiting expense dated before its account's opening date.** Expected: it shows in History, but the balance and total don't change. Test: `waitingEntryBeforeOpeningDateLeavesBalance` (Task 4).
5. **Undo tapped twice quickly, or undo after the row was already attempted.** Expected: exactly one delete is queued, and the server ends with nothing. Test: `undoAfterAttemptQueuesOneDelete` (Task 3).

---

### Task 1: The queue on the phone

**Files:**
- Modify: `mobile/package.json` (the four dependencies above, via `npx expo install expo-sqlite @react-native-community/netinfo` and `npm install -w mobile @tanstack/react-query-persist-client@5.109.0 @tanstack/query-async-storage-persister@5.109.0`)
- Create: `mobile/src/offline/db.js`, `mobile/src/offline/queue.js`
- Create: `mobile/test/fakeSqlite.js`; modify `mobile/test/setup.js` (mock `expo-sqlite` with it, and give each test a fresh database)
- Test: `mobile/test/queue.test.js`

**Interfaces:**
- Produces:
  - `db.js`: `getDb() -> Promise<SQLiteDatabase>`, which opens `spendly.db` once and runs `migrate`. `migrate` creates `queue(seq INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, entry_id TEXT NOT NULL, op TEXT NOT NULL CHECK (op IN ('create','update','delete')), body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'waiting', attempts INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL DEFAULT 0, problem TEXT, server_version INTEGER, created_at INTEGER NOT NULL)` with an index on `(user_id, seq)`, tracked by `PRAGMA user_version`.
  - `queue.js`:
    - `queue.list(userId) -> Promise<Row[]>`, oldest first. A Row is `{ seq, entryId, op, body, status, attempts, nextAt, problem, serverVersion }`, with `body` and `problem` parsed from JSON.
    - `queue.add(userId, { entryId, op, body })`
    - `queue.update(seq, changes)`, where changes may hold `status`, `attempts`, `nextAt`, `problem`, `serverVersion` or `body`
    - `queue.remove(seq)`
    - `queue.removeEntry(userId, entryId)`
    - `queue.resetSending(userId)`
    - `queue.subscribe(listener) -> unsubscribe`, notified after every write
  - `fakeSqlite.js` implements `openDatabaseAsync(name) -> { execAsync, runAsync, getAllAsync, getFirstAsync }` over `node:sqlite` `DatabaseSync(':memory:')`, plus `__reset()`.

- [ ] **Step 1: Write the failing tests** in `queue.test.js`:
  - `keeps rows in order for each user`: add two rows for `u1` and one for `u2`. `list('u1')` gives two rows in seq order with parsed bodies, and `list('u2')` gives one.
  - `survives reopening the database`: add a row, clear the module cache (`jest.resetModules`, keeping the fake's data), and `list` still has it.
  - `puts rows left sending back to waiting`.
  - `tells listeners after every write`.
- [ ] **Step 2: Run** `npm test -w mobile -- queue`. Expected: FAIL, because `src/offline/queue` can't be found.
- [ ] **Step 3: Install the dependencies, and write `fakeSqlite.js`, `db.js` and `queue.js`.** All SQL uses `?` parameters, never string building.
- [ ] **Step 4: Run** `npm test -w mobile -- queue` (PASS), then `npm test -w mobile` (all 184 earlier tests still pass) and `npx expo-doctor` in `mobile` (no new problems).
- [ ] **Step 5: Commit** `feat: a queue on the phone for saving while offline`.

### Task 2: The sender

**Files:**
- Create: `mobile/src/offline/sync.js`
- Test: `mobile/test/sync.test.js`

**Interfaces:**
- Consumes: `queue` (Task 1); `transactionsApi.create/update/remove/get`; `toApiError`; `session`.
- Produces:
  - `sync.run(userId) -> Promise<void>`. Calls made together share one run, and a call during a run makes it go round once more.
  - `sync.retryDelay(attempts) -> ms` returns `min(2000 * 2^(attempts-1), 300000)`.
  - `sync.subscribe(listener)` and `sync.getState() -> { running, needsLogin }`.
  - `sync.onSent(callback)` is called after each row the server confirms, so the root can refresh accounts, History and categories.
- **The rules, per row (the row with the lowest seq whose `nextAt <= now` and whose entry has no earlier row still waiting):**
  - `create` sends `body` and gets 200 or 201. The row is removed, and the reply's `version` is written into the `body.version` of the entry's next `update` row.
  - `update` sends `PUT` with `body`, whose version is the latest known. On 200 the row is removed, and the version is passed on as above.
  - `delete` sends `DELETE`. On 200 the row is removed.
  - A network error, timeout or 5xx sets the row back to `waiting`, adds one to `attempts`, and sets `nextAt = now + retryDelay(attempts)`. The run stops, and a timer starts the next one.
  - On 410 `transaction_deleted`, every row for that entry is removed quietly.
  - 400 and 404 set `needs_attention` with `problem = { title, fieldErrors }`.
  - A 409 on `update` follows the 409 ruling above.
  - A 401 after the client's own refresh failed means the session is gone: stop, set `needsLogin`, and leave the row `waiting`.
  - Before each send the row is marked `sending` and `attempts + 1`.

- [ ] **Step 1: Write the failing tests** in `sync.test.js`, using `mockHttp` and fake timers:
  - `sends rows oldest first, one at a time`
  - `sendsOnceAcrossARestart`: the first create gets a network error after the server saved it. Then `resetSending`, a fresh `run`, the mock returns the saved record, and `create` was called twice with the same ID, with one row removed.
  - `editAfterLostReplyUsesTheServerVersion`
  - `retries with growing waits, capped at five minutes`: retryDelay of 1, 2 and 10 gives 2000, 4000 and 300000.
  - `a 409 whose server copy matches is done`
  - `a 409 whose server copy differs needs attention`
  - `410 drops every row for that entry`
  - `a refusal needs attention and keeps the next entry moving`
  - `an expired session stops and keeps rows waiting`
  - `never logs amounts or merchants`: spy on `console.*` through one failing run and check the output.
- [ ] **Step 2: Run** `npm test -w mobile -- sync`. Expected: FAIL, because `src/offline/sync` can't be found.
- [ ] **Step 3: Write `sync.js` to the rules above.**
- [ ] **Step 4: Run** `npm test -w mobile -- sync` (PASS), then the whole suite.
- [ ] **Step 5: Commit** `feat: send queued entries exactly once, in order`.

### Task 3: Quick add, undo and edit through the queue

**Files:**
- Create: `mobile/src/offline/useOffline.js`
- Modify: `mobile/app/(tabs)/add.js`, `mobile/app/transaction/[id].js`, `mobile/app/_layout.js`
- Test: `mobile/test/quick-add.test.js` (update), `mobile/test/offline-edit.test.js`

**Interfaces:**
- Consumes: `queue`, `sync` (Tasks 1 and 2).
- Produces, in `useOffline.js`:
  - `offline.save(userId, body)`: adds a `create` row, then `sync.run`.
  - `offline.change(userId, entryId, fields)`: if the entry's create row has `attempts === 0`, its body is merged with `fields`. Otherwise a new `update` row is added, carrying the latest known version (or the row's `serverVersion` after a 409).
  - `offline.undo(userId, entryId)`: if nothing for the entry has been attempted, `removeEntry`. Otherwise one `delete` row is added, unless the entry already has one.
  - `useQueue() -> Row[]` for the logged-in user, re-rendering on changes.
  - `useSyncTriggers()`: called once in `_layout.js` while signed in. It runs `resetSending` and then `sync.run` on open, on NetInfo going from offline to online, and on `AppState` becoming `active`. It also wires TanStack's `onlineManager` to NetInfo, and calls `afterMoneyChange` from `sync.onSent`.
- **Quick add:** `save` builds the same body as today, calls `offline.save` and shows "Saved · Undo" at once. It never shows the offline error. The reopened-account note still shows if the sender's reply has `reopenedAccounts` while the toast is up. The `unanswered`, `saving` and `undone` refs go, because the queue now does their job. Undo calls `offline.undo`.
- **Edit screen:** when the entry has queue rows, the form loads from the queue's view of the entry (Task 4's `entryFromQueue`). Saving calls `offline.change`, and Delete calls `offline.undo`. Both work offline and go back at once. Entries with no queue rows behave exactly as today.

- [ ] **Step 1: Write the failing tests:**
  - quick-add: `saves to the queue when offline`. The POST fails with a network error, the toast still says "Saved", the queue has one waiting create, and the amount is cleared.
  - quick-add: `undo before any attempt leaves nothing to send`
  - quick-add: `undoAfterAttemptQueuesOneDelete`. The first attempt fails offline, Undo is tapped twice, and the queue holds a create and one delete.
  - offline-edit: `edits a waiting expense offline by changing its create`
  - offline-edit: `edits an attempted expense with an update after it`
  - offline-edit: `a saved entry with nothing queued still needs a connection`. This is today's message, unchanged.
- [ ] **Step 2: Run** these tests. Expected: FAIL, because quick add still shows "You’re offline…" and there is no queue path.
- [ ] **Step 3: Write `useOffline.js`, and change `add.js`, `[id].js` and `_layout.js`.** Update the old quick-add tests that expected the offline error or the `unanswered` retry, because the queue replaces both. Record each changed expectation in the ledger.
- [ ] **Step 4: Run** the whole suite. Expected: all pass.
- [ ] **Step 5: Commit** `feat: quick add saves while offline, with undo and edit`.

### Task 4: Waiting entries in History, balances and banners

**Files:**
- Create: `mobile/src/offline/view.js`, `mobile/src/offline/SyncBanner.js`, `mobile/src/offline/FixSheet.js`
- Modify: `mobile/app/(tabs)/history.js`, `mobile/app/(tabs)/index.js`, `mobile/app/accounts.js`, `mobile/app/account/[id].js`, `mobile/src/transactions/TransactionRow.js`
- Test: `mobile/test/offline-view.test.js` (pure functions), `mobile/test/offline-screens.test.js`

**Interfaces:**
- Consumes: `useQueue` (Task 3); `paise.js` (`toPaise`, `fromPaise`).
- Produces, in `view.js`, all pure functions:
  - `pendingEntries(rows) -> Map<entryId, { entry, status, problem, removed }>` applies each entry's rows in order. `entry` is the transaction as it will be once synced, and `removed` is true when a delete is queued.
  - `entryFromQueue(rows, entryId)`
  - `withPending(pages, pending) -> pages`: server rows with a pending update show the queued values, those with a pending delete are hidden, and new waiting entries are placed into their day by `localDate` and `occurredAt`. Each shown entry carries `sync: 'waiting' | 'attention'`. Day spending adds waiting expenses.
  - `withPendingBalances(accountList, pending, serverIds) -> accountList`: for each entry not yet on the server (or changed or removed there), it adds the paise difference to its account's balance when `localDate >= openingDate`, and the same difference to `total`. A credit-card account also adds it to `cardDues`. It returns the amounts as text again.
  - `summary(pending) -> { waiting, attention, noun }`, where noun follows the mixed-wording ruling.
- `SyncBanner` shows the offline banner (with the clock icon) when NetInfo says offline and `waiting > 0`, and the alert banner when `attention > 0`. Home and History show it.
- `TransactionRow` with `sync` shows "Waiting to sync" with the clock icon, or "Needs attention. Tap to fix" with the alert icon, as its note. A row needing attention opens `FixSheet`, with "Delete" (`offline.undo`) and "Save" (`offline.change` with the row's `serverVersion`, then `sync.run`).

- [ ] **Step 1: Write the failing tests:**
  - offline-view: `adds a waiting expense to its account and the total`
  - offline-view: `waitingEntryBeforeOpeningDateLeavesBalance`
  - offline-view: `an edited amount adds only the difference`
  - offline-view: `a queued delete hides the row and takes it out of the totals`
  - offline-view: `places waiting entries in their day and adds them to day spending`
  - offline-view: `counts and names waiting entries`, covering "1 expense", "2 entries" and "3 income"
  - offline-screens: `History shows waiting rows and the offline banner`, with the exact wording
  - offline-screens: `a refused row opens Fix this expense, and Save sends it again`
  - offline-screens: `Home's total includes what's waiting`
- [ ] **Step 2: Run** these tests. Expected: FAIL, because the modules are missing.
- [ ] **Step 3: Write `view.js`, `SyncBanner.js` and `FixSheet.js`, and wire them into the screens.**
- [ ] **Step 4: Run** the whole suite. Expected: all pass.
- [ ] **Step 5: Commit** `feat: show waiting entries in History, balances and banners`.

### Task 5: Offline viewing, logging out, and a second user

**Files:**
- Create: `mobile/src/offline/persist.js`, `mobile/src/offline/LogoutSheet.js`
- Modify: `mobile/app/_layout.js`, `mobile/app/settings.js`
- Test: `mobile/test/offline-session.test.js`
- Docs: `docs/progress.md`

**Interfaces:**
- Produces:
  - `persist.js` sets up `PersistQueryClientProvider` options using `createAsyncStoragePersister({ storage: kv-store, key: 'spendly.cache.' + userId })`.
    - Only queries whose key starts with `accounts` or `categories`, and the first page of the default History list, are dehydrated.
    - The cache is kept for 7 days.
    - `buster` is the user ID, so another user's cache is never restored.
  - `clearCache(userId)` runs on logout.
  - `LogoutSheet` opens from "Log out" when `summary(pending).waiting + attention > 0`. "Sync now" runs `sync.run`, then closes if the queue emptied, or stays open with the new count. "Log out anyway" calls `session.signOut()` and leaves the queue as it is.

- [ ] **Step 1: Write the failing tests:**
  - `shows the last accounts and History when offline after a restart`
  - `logging out with entries waiting warns first`, checking the exact sheet wording
  - `Log out anyway keeps the queue for next time`: log out, log the same user back in, and the rows send.
  - `anotherUserNeverSeesTheQueue`: user B logs in. History, the total and the banner show nothing of A's rows, and no request carries A's entry IDs.
  - `logging out clears the cache but not the queue`
- [ ] **Step 2: Run** these tests. Expected: FAIL.
- [ ] **Step 3: Write `persist.js` and `LogoutSheet.js`, and wire them into `_layout.js` and `settings.js`.**
- [ ] **Step 4: Run** the whole mobile suite, `npm test -w design` and `npx expo-doctor`. Then update `docs/progress.md`: 6b is merged (PR 7), 6c is built, the test counts, and the tech-debt line about offline saving is removed.
- [ ] **Step 5: Commit** `feat: offline viewing, and a warning before logging out with entries waiting`.

### Phone check (Done when, owner)

Turn on flight mode and add three expenses. Edit one and undo another. Close the app completely and reopen it. Turn flight mode off, and see exactly two expenses on the server, each once.
