// What the queue means for the screens: each waiting entry as it will be once it's synced, and
// what that does to History, balances and the total. Pure functions, so the screens and their
// tests share one answer. Money is added in whole paise (BigInt), never as a JavaScript number.
import { fromPaise, toPaise } from '../money/paise';

/**
 * Applies each entry's rows in order. Returns Map<entryId, Pending> where Pending is
 * { entry, server, status, problem, serverVersion, removed, created }:
 * - entry: the transaction as it will be once synced (null if only a delete is known)
 * - server: what the server has now as far as the phone knows (null if its create is still queued)
 * - status: 'attention' if any row for it needs attention, else 'waiting'
 * - removed: a delete is waiting; created: its create is still queued
 */
export function pendingEntries(rows) {
  const entries = new Map();
  for (const row of rows ?? []) {
    let current = entries.get(row.entryId);
    if (!current) {
      current = { entry: null, server: row.op === 'create' ? null : row.base ?? null, status: 'waiting', problem: null,
        serverVersion: null, removed: false, created: false };
      current.entry = current.server ? { ...current.server } : null;
    }
    if (row.op === 'create') {
      current.entry = { ...row.body };
      current.created = true;
    } else if (row.op === 'update') {
      current.entry = { ...(current.entry ?? {}), ...row.body, id: row.entryId };
    } else {
      current.removed = true;
    }
    if (row.status === 'needs_attention') {
      current.status = 'attention';
      current.problem = row.problem;
      current.serverVersion = row.serverVersion;
    }
    entries.set(row.entryId, current);
  }
  return entries;
}

/** One entry's queued state, or null when nothing for it is waiting. */
export function entryFromQueue(rows, entryId) {
  return pendingEntries((rows ?? []).filter((r) => r.entryId === entryId)).get(entryId) ?? null;
}

/** The entry's effect on its account in paise: minus for an expense, plus for income. */
function signed(t) {
  if (!t || (t.type !== 'expense' && t.type !== 'income') || !t.amount) return null;
  const paise = toPaise(t.amount);
  return { accountId: t.accountId, localDate: t.localDate, paise: t.type === 'expense' ? -paise : paise };
}

const final = (p) => (p.removed ? null : p.entry);

/**
 * Accounts, the total and card dues with waiting entries added: the difference between each entry
 * as it will be and as the server has it. An entry dated before its account's opening date doesn't
 * change the balance (money rule 3). Archived accounts aren't in the total, so they're left alone.
 */
export function withPendingBalances(list, pending) {
  if (!list?.accounts || !pending?.size) return list;
  const balances = new Map(list.accounts.map((a) => [a.id, toPaise(a.balance)]));
  let total = toPaise(list.total);
  let cardDues = toPaise(list.cardDues ?? '0.00');
  let changed = false;
  const apply = (effect, sign) => {
    if (!effect) return;
    const account = list.accounts.find((a) => a.id === effect.accountId);
    if (!account || account.archived || effect.localDate < account.openingDate) return;
    const change = sign * effect.paise;
    balances.set(account.id, balances.get(account.id) + change);
    total += change;
    if (account.type === 'credit_card') cardDues += change;
    changed = true;
  };
  for (const p of pending.values()) {
    apply(signed(final(p)), 1n);
    apply(signed(p.server), -1n);
  }
  if (!changed) return list;
  return {
    ...list,
    accounts: list.accounts.map((a) => ({ ...a, balance: fromPaise(balances.get(a.id)) })),
    total: fromPaise(total),
    cardDues: fromPaise(cardDues),
  };
}

const newestFirst = (a, b) => (a.localDate === b.localDate
  ? Date.parse(b.occurredAt) - Date.parse(a.occurredAt) : (a.localDate < b.localDate ? 1 : -1));

/**
 * History's pages with waiting entries shown: queued edits replace what the server sent, queued
 * deletes hide rows, and (when insert is true, as on the unfiltered list) entries not on the server
 * yet go into the first page by day and time. Day spending and income follow. Each waiting row
 * carries sync: 'waiting' or 'attention'.
 */
export function withPending(pages, pending, { insert = true } = {}) {
  if (!pending?.size) return pages;
  const next = (pages?.length ? pages : [{ items: [], page: 0, size: 50, hasMore: false, dayTotals: [] }])
    .map((page) => ({ ...page, items: [...page.items], dayTotals: page.dayTotals.map((d) => ({ ...d })) }));
  const days = new Map(); // date -> { spending, income } changes in paise
  const count = (t, sign) => {
    if (!t || (t.type !== 'expense' && t.type !== 'income')) return;
    const day = days.get(t.localDate) ?? { spending: 0n, income: 0n };
    day[t.type === 'expense' ? 'spending' : 'income'] += sign * toPaise(t.amount);
    days.set(t.localDate, day);
  };
  const seen = new Set();
  for (const page of next) {
    page.items = page.items.flatMap((item) => {
      const p = pending.get(item.id);
      if (!p) return [item];
      seen.add(item.id);
      count(item, -1n);
      if (p.removed) return [];
      const shown = { ...item, ...p.entry, sync: p.status };
      count(shown, 1n);
      return [shown];
    });
  }
  if (insert) {
    const fresh = [...pending.entries()].filter(([id, p]) => p.created && !p.removed && !seen.has(id))
      .map(([, p]) => ({ ...p.entry, sync: p.status }));
    fresh.forEach((t) => count(t, 1n));
    next[0].items = [...next[0].items, ...fresh].sort(newestFirst);
  }
  for (const [date, change] of days) {
    let found = false;
    for (const page of next) {
      for (const day of page.dayTotals) {
        if (day.date !== date) continue;
        found = true;
        day.spending = fromPaise(toPaise(day.spending) + change.spending);
        day.income = fromPaise(toPaise(day.income ?? '0.00') + change.income);
      }
    }
    if (!found) next[0].dayTotals.push({ date, spending: fromPaise(change.spending), income: fromPaise(change.income) });
  }
  return next;
}

/** How many entries are waiting and how many need attention, and what to call them. */
export function summary(pending) {
  let waiting = 0;
  let attention = 0;
  const types = new Set();
  for (const p of pending?.values() ?? []) {
    if (p.status === 'attention') attention += 1;
    else waiting += 1;
    types.add((p.entry ?? p.server)?.type ?? 'entry');
  }
  const kind = types.size === 1 && (types.has('expense') || types.has('income')) ? [...types][0] : 'entry';
  return { waiting, attention, kind };
}

/** "1 expense", "2 expenses", "3 income", "2 entries": the noun for n entries of a kind. */
export function nounFor(kind, n) {
  if (kind === 'income') return 'income';
  if (kind === 'expense') return n === 1 ? 'expense' : 'expenses';
  return n === 1 ? 'entry' : 'entries';
}

/** What an entry adds to a month: spending (expenses) or income, in paise, by category. */
function monthEffect(t, month) {
  if (!t || !t.amount || !t.localDate?.startsWith(`${month}-`)) return null;
  if (t.type !== 'expense' && t.type !== 'income') return null;
  return { type: t.type, categoryId: t.categoryId ?? null, paise: toPaise(t.amount) };
}

/**
 * Home's month (see the server's summary) with waiting entries in it: each entry as it will be
 * counts instead of as the server has it. Categories stay largest first, and one that reaches zero
 * goes. With no summary loaded yet (offline from the start), it starts from nothing.
 */
export function withPendingSummary(loaded, pending, month) {
  const summaryOfMonth = Array.isArray(loaded?.categories) ? loaded : undefined; // anything else isn't one
  const base = summaryOfMonth ?? { month, spending: '0.00', income: '0.00', categories: [], firstMonth: null };
  if (!pending?.size) return summaryOfMonth;
  let spending = toPaise(base.spending);
  let income = toPaise(base.income);
  const byCategory = new Map(base.categories.map((c) => [c.categoryId, toPaise(c.spending)]));
  let firstMonth = base.firstMonth;
  const apply = (effect, sign) => {
    if (!effect) return;
    if (effect.type === 'income') {
      income += sign * effect.paise;
      return;
    }
    spending += sign * effect.paise;
    byCategory.set(effect.categoryId, (byCategory.get(effect.categoryId) ?? 0n) + sign * effect.paise);
  };
  for (const p of pending.values()) {
    const shown = final(p);
    apply(monthEffect(shown, month), 1n);
    apply(monthEffect(p.server, month), -1n);
    const first = shown?.localDate ? shown.localDate.slice(0, 7) : null;
    if (first && (!firstMonth || first < firstMonth)) firstMonth = first;
  }
  const categories = [...byCategory].filter(([, paise]) => paise > 0n)
    .sort(([a, x], [b, y]) => (x === y ? String(a).localeCompare(String(b)) : (y > x ? 1 : -1)))
    .map(([categoryId, paise]) => ({ categoryId, spending: fromPaise(paise) }));
  return { ...base, spending: fromPaise(spending), income: fromPaise(income), categories, firstMonth };
}

/** Home's Recent: the month's five newest, with waiting entries in place (see withPending). */
export function withPendingRecent(page, pending, month) {
  const pages = withPending(Array.isArray(page?.items) ? [page] : undefined, pending, { insert: true }) ?? [];
  return pages.flatMap((p) => p.items).filter((t) => t.localDate?.startsWith(`${month}-`)).slice(0, 5);
}
