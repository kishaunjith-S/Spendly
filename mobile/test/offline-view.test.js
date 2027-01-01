// What the queue means for the screens: waiting entries in History, balances and the total.
import { nounFor, pendingEntries, summary, withPending, withPendingBalances } from '../src/offline/view';

const CASH = { id: 'cash1', name: 'Cash', type: 'cash', openingBalance: '1000.00', openingDate: '2026-12-01',
  balance: '1000.00', archived: false };
const CARD = { id: 'card1', name: 'HDFC card', type: 'credit_card', openingBalance: '0.00', openingDate: '2026-12-01',
  balance: '-500.00', archived: false };
const LIST = { accounts: [CASH, CARD], total: '500.00', cardDues: '-500.00' };

const entry = (id, extra = {}) => ({ id, type: 'expense', amount: '250.00', categoryId: 'food', accountId: 'cash1',
  merchant: null, occurredAt: '2027-01-01T05:30:00.000Z', localDate: '2027-01-01', timeZone: 'Asia/Kolkata', ...extra });
let seq = 0;
const row = (op, body, extra = {}) => ({ seq: (seq += 1), entryId: body.id, op, body, status: 'waiting', attempts: 0,
  nextAt: 0, problem: null, serverVersion: null, base: null, ...extra });

describe('balances', () => {
  it('adds a waiting expense to its account and the total', () => {
    const next = withPendingBalances(LIST, pendingEntries([row('create', entry('a'))]));
    expect(next.accounts[0].balance).toBe('750.00');
    expect(next.total).toBe('250.00');
    expect(next.cardDues).toBe('-500.00');
    expect(LIST.accounts[0].balance).toBe('1000.00'); // the server's data is left alone
  });

  it('adds income, and card spending to the card dues', () => {
    const next = withPendingBalances(LIST, pendingEntries([
      row('create', entry('a', { type: 'income', amount: '100.50' })),
      row('create', entry('b', { accountId: 'card1', amount: '99.99' }))]));
    expect(next.accounts.map((a) => a.balance)).toEqual(['1100.50', '-599.99']);
    expect(next.total).toBe('500.51');
    expect(next.cardDues).toBe('-599.99');
  });

  it('waitingEntryBeforeOpeningDateLeavesBalance', () => {
    const next = withPendingBalances(LIST, pendingEntries([row('create', entry('a', { localDate: '2026-11-30' }))]));
    expect(next.accounts[0].balance).toBe('1000.00');
    expect(next.total).toBe('500.00');
  });

  it('an edited amount adds only the difference', () => {
    // Already on the server at 250 (the base); the queued edit makes it 300.
    const next = withPendingBalances(LIST, pendingEntries([
      row('update', { ...entry('a', { amount: '300.00' }), version: 1 }, { base: entry('a') })]));
    expect(next.accounts[0].balance).toBe('950.00');
  });

  it('a queued delete takes it out of the totals', () => {
    const next = withPendingBalances(LIST, pendingEntries([row('delete', { id: 'a' }, { base: entry('a') })]));
    expect(next.accounts[0].balance).toBe('1250.00');
    expect(next.total).toBe('750.00');
  });

  it('a create and its undo change nothing', () => {
    const next = withPendingBalances(LIST, pendingEntries([row('create', entry('a')), row('delete', { id: 'a' })]));
    expect(next).toEqual(LIST);
  });
});

describe('History', () => {
  const lunch = { ...entry('s1', { amount: '100.00', occurredAt: '2027-01-01T07:00:00.000Z' }), version: 0 };
  const page = (items, dayTotals) => ({ items, page: 0, size: 50, hasMore: false, dayTotals });

  it('places waiting entries in their day and adds them to day spending', () => {
    const pages = [page([lunch], [{ date: '2027-01-01', spending: '100.00', income: '0.00' }])];
    const next = withPending(pages, pendingEntries([
      row('create', entry('a', { occurredAt: '2027-01-01T09:00:00.000Z' })),
      row('create', entry('b', { localDate: '2026-12-31', occurredAt: '2026-12-31T09:00:00.000Z', amount: '40.00' })),
      row('create', entry('c', { type: 'income', amount: '5000.00' }))]));
    expect(next[0].items.map((t) => [t.id, t.sync ?? null])).toEqual([
      ['a', 'waiting'], ['s1', null], ['c', 'waiting'], ['b', 'waiting']]); // newest first, by day then time
    expect(next[0].dayTotals).toEqual([{ date: '2027-01-01', spending: '350.00', income: '5000.00' },
      { date: '2026-12-31', spending: '40.00', income: '0.00' }]);
  });

  it('shows a queued edit and hides a queued delete', () => {
    const other = { ...lunch, id: 's2' };
    const pages = [page([lunch, other], [{ date: '2027-01-01', spending: '200.00', income: '0.00' }])];
    const next = withPending(pages, pendingEntries([
      row('update', { ...lunch, amount: '150.00' }, { base: lunch }),
      row('delete', { id: 's2' }, { base: other, status: 'needs_attention', problem: { title: 'No' } })]));
    expect(next[0].items.map((t) => [t.id, t.amount, t.sync])).toEqual([['s1', '150.00', 'waiting']]);
    expect(next[0].dayTotals[0].spending).toBe('150.00');
  });

  it('marks an entry the server refused', () => {
    const next = withPending([page([], [])], pendingEntries([
      row('create', entry('a'), { status: 'needs_attention', attempts: 1, problem: { title: 'Check the details' } })]));
    expect(next[0].items[0]).toMatchObject({ id: 'a', sync: 'attention' });
  });

  it('shows waiting entries even when History could not load', () => {
    const next = withPending(undefined, pendingEntries([row('create', entry('a'))]));
    expect(next[0].items.map((t) => t.id)).toEqual(['a']);
  });
});

it('counts and names waiting entries', () => {
  const income = (id) => row('create', entry(id, { type: 'income' }));
  expect(summary(pendingEntries([]))).toEqual({ waiting: 0, attention: 0, kind: 'entry' });
  expect(summary(pendingEntries([row('create', entry('a'))]))).toMatchObject({ waiting: 1, kind: 'expense' });
  expect(summary(pendingEntries([row('create', entry('a')), income('b')]))).toMatchObject({ waiting: 2, kind: 'entry' });
  expect(summary(pendingEntries([income('a'), income('b'), income('c')]))).toMatchObject({ waiting: 3, kind: 'income' });
  expect(summary(pendingEntries([row('create', entry('a'), { status: 'needs_attention' }), row('create', entry('b'))])))
    .toEqual({ waiting: 1, attention: 1, kind: 'expense' });
  expect([['expense', 1], ['expense', 2], ['income', 3], ['entry', 1], ['entry', 2]].map(([k, n]) => nounFor(k, n)))
    .toEqual(['expense', 'expenses', 'income', 'entry', 'entries']);
});
