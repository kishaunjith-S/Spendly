// Home's figures with waiting entries, and month arithmetic: pure functions, worked out by hand.
import { monthLabel, monthOf, monthRange, shiftMonth } from '../src/money/months';
import { pendingEntries, withPendingRecent, withPendingSummary } from '../src/offline/view';

const expense = (id, amount, categoryId, localDate, extra = {}) => ({ id, type: 'expense', amount, categoryId,
  accountId: 'cash1', localDate, occurredAt: `${localDate}T06:00:00.000Z`, ...extra });
const create = (body) => ({ entryId: body.id, op: 'create', body, status: 'waiting', base: null });
const update = (body, base) => ({ entryId: body.id, op: 'update', body, status: 'waiting', base });
const remove = (id, base) => ({ entryId: id, op: 'delete', body: { id }, status: 'waiting', base });

const DECEMBER = { month: '2026-12', spending: '590.50', income: '5000.00', firstMonth: '2026-11',
  categories: [{ categoryId: 'food', spending: '550.50' }, { categoryId: 'transport', spending: '40.00' }] };

describe('months', () => {
  it('works out months', () => {
    expect(monthOf('2026-12-31')).toBe('2026-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftMonth('2026-03', -14)).toBe('2025-01');
    expect(monthRange('2024-02')).toEqual({ from: '2024-02-01', to: '2024-02-29' });
    expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(monthLabel('2026-12')).toBe('December 2026');
  });
});

describe('withPendingSummary', () => {
  it('adds a waiting expense in the month to spending and its category', () => {
    const pending = pendingEntries([create(expense('n1', '100', 'shopping', '2026-12-20'))]);
    // 590.50 + 100 = 690.50; Shopping 100 goes between Food 550.50 and Transport 40.
    expect(withPendingSummary(DECEMBER, pending, '2026-12')).toEqual({ ...DECEMBER, spending: '690.50',
      categories: [{ categoryId: 'food', spending: '550.50' }, { categoryId: 'shopping', spending: '100.00' },
        { categoryId: 'transport', spending: '40.00' }] });
  });

  it('leaves out waiting entries in other months, and income from spending', () => {
    const pending = pendingEntries([create(expense('n1', '100', 'food', '2026-11-30')),
      create({ ...expense('n2', '2000', 'salary', '2026-12-05'), type: 'income' })]);
    const shown = withPendingSummary(DECEMBER, pending, '2026-12');
    expect(shown.spending).toBe('590.50');
    expect(shown.income).toBe('7000.00');
    expect(shown.categories).toEqual(DECEMBER.categories);
  });

  it('moves a waiting edit between categories and months', () => {
    const was = expense('s1', '300.50', 'food', '2026-12-15');
    // Food 300.50 becomes Transport 350: Food 250, Transport 390, spending 640.
    const recategorised = pendingEntries([update({ ...was, categoryId: 'transport', amount: '350.00' }, was)]);
    expect(withPendingSummary(DECEMBER, recategorised, '2026-12')).toMatchObject({ spending: '640.00',
      categories: [{ categoryId: 'transport', spending: '390.00' }, { categoryId: 'food', spending: '250.00' }] });
    // Moved to November: December loses 300.50.
    const moved = pendingEntries([update({ ...was, localDate: '2026-11-15' }, was)]);
    expect(withPendingSummary(DECEMBER, moved, '2026-12')).toMatchObject({ spending: '290.00',
      categories: [{ categoryId: 'food', spending: '250.00' }, { categoryId: 'transport', spending: '40.00' }] });
  });

  it('takes out a waiting delete, and drops a category that reaches zero', () => {
    const metro = expense('m1', '40', 'transport', '2026-12-01');
    const shown = withPendingSummary(DECEMBER, pendingEntries([remove('m1', metro)]), '2026-12');
    expect(shown.spending).toBe('550.50');
    expect(shown.categories).toEqual([{ categoryId: 'food', spending: '550.50' }]);
  });

  it('starts from nothing when the summary never loaded, and knows the first month', () => {
    const pending = pendingEntries([create(expense('n1', '99.99', 'food', '2027-01-01'))]);
    expect(withPendingSummary(undefined, pending, '2027-01')).toEqual({ month: '2027-01', spending: '99.99',
      income: '0.00', categories: [{ categoryId: 'food', spending: '99.99' }], firstMonth: '2027-01' });
    expect(withPendingSummary({ ...DECEMBER, firstMonth: null, month: '2027-01' }, pending, '2027-01').firstMonth)
      .toBe('2027-01');
  });
});

describe('withPendingRecent', () => {
  const page = { items: [expense('a', '10', 'food', '2026-12-30'), expense('b', '20', 'food', '2026-12-29')],
    page: 0, size: 5, hasMore: false, dayTotals: [] };

  it('puts a waiting entry of the month in order, keeps five, and leaves out other months', () => {
    const pending = pendingEntries([create(expense('n1', '5', 'food', '2026-12-31')),
      create(expense('n2', '5', 'food', '2027-01-01')), create(expense('n3', '5', 'food', '2026-12-29', {
        occurredAt: '2026-12-29T01:00:00.000Z' }))]);
    expect(withPendingRecent(page, pending, '2026-12').map((t) => t.id)).toEqual(['n1', 'a', 'b', 'n3']);
    const many = { ...page, items: ['c', 'd', 'e', 'f', 'g'].map((id) => expense(id, '1', 'food', '2026-12-10')) };
    expect(withPendingRecent(many, pending, '2026-12')).toHaveLength(5);
  });

  it('hides a waiting delete', () => {
    expect(withPendingRecent(page, pendingEntries([remove('a', page.items[0])]), '2026-12').map((t) => t.id))
      .toEqual(['b']);
  });
});
