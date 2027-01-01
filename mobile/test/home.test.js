// The live Home screen (Phase 7 design): balance, a month picker, Spent, Where it went and Recent.
// Every figure on screen is checked against sample data worked out by hand in the comments.
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';

import { deviceTimeZone, todayIn } from '../src/money/dates';
import { monthLabel, monthOf, monthRange, shiftMonth } from '../src/money/months';
import { queue } from '../src/offline/queue';
import { CATEGORIES, EMPTY_PAGE, eventually, loggedIn } from './helpers';
import http from './mockHttp';

const THIS = monthOf(todayIn(deviceTimeZone()));
const LAST = shiftMonth(THIS, -1);
const day = (month, d) => `${month}-${String(d).padStart(2, '0')}`;

const CASH = { id: 'cash1', name: 'Cash', type: 'cash', currency: 'INR', openingBalance: '84250.00',
  openingDate: '2020-01-01', balance: '84250.00', archived: false, defaultCash: true, canArchive: false, version: 0 };
const entry = (id, amount, categoryId, localDate, extra = {}) => ({ id, type: 'expense', amount, categoryId,
  accountId: 'cash1', localDate, occurredAt: `${localDate}T06:00:00.000Z`, timeZone: 'Asia/Kolkata', merchant: null,
  description: null, paymentMethod: null, notes: null, version: 0, ...extra });

// This month, by hand: Rent 9,000 + Food 5,500 + Shopping 3,050 + Transport 2,680 + Bills 1,250
// + Health 200 = 21,680 spent. Six categories, so "See all categories" shows the sixth.
const SUMMARY = {
  [THIS]: { month: THIS, spending: '21680.00', income: '50000.00', firstMonth: LAST, categories: [
    { categoryId: 'rent', spending: '9000.00' }, { categoryId: 'food', spending: '5500.00' },
    { categoryId: 'shopping', spending: '3050.00' }, { categoryId: 'transport', spending: '2680.00' },
    { categoryId: 'bills', spending: '1250.00' }, { categoryId: 'health', spending: '200.00' }] },
  [LAST]: { month: LAST, spending: '0.00', income: '0.00', firstMonth: LAST, categories: [] },
};
const RECENT = { [THIS]: [entry('r1', '250.00', 'food', day(THIS, 1), { merchant: 'Lunch' }),
  entry('r2', '9000.00', 'rent', day(THIS, 1))] };

function server({ summaries = SUMMARY, recent = RECENT } = {}) {
  const get = http.get.getMockImplementation();
  http.get.mockImplementation(async (url, config) => {
    if (url === '/api/v1/accounts') return { data: { accounts: [CASH], total: '84250.00', cardDues: '0.00' } };
    if (url === '/api/v1/categories') return { data: { categories: CATEGORIES } };
    if (url === '/api/v1/transactions/summary') {
      const month = config.params.month;
      return { data: summaries[month] ?? { month, spending: '0.00', income: '0.00', categories: [], firstMonth: LAST } };
    }
    if (url === '/api/v1/transactions') {
      const month = config.params.from ? monthOf(config.params.from) : null;
      return { data: { ...EMPTY_PAGE, items: (month && config.params.size === 5 ? recent[month] : null) ?? [] } };
    }
    return get(url, config);
  });
}

async function open() {
  await loggedIn();
  server();
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByText('Spent ₹21,680');
}

/** A Where it went bar (Recent's rows start with a name too, but don't open History). */
const bar = (name) => screen.getByRole('button', { name: new RegExp(`^${name}, .*Opens History\\.$`) });

it('shows the balance, this month’s spending, where it went and recent', async () => {
  await open();

  expect(screen.getByText('₹84,250')).toBeTruthy();
  expect(screen.getByRole('button', { name: `${monthLabel(THIS)}. Shows this month.` })).toBeTruthy();
  // The top five, largest first; Health (the sixth) waits for "See all categories".
  expect(bar('Rent').props.accessibilityLabel).toBe('Rent, ₹9,000. Opens History.');
  expect(bar('Food').props.accessibilityLabel).toBe('Food, ₹5,500. Opens History.');
  expect(bar('Shopping')).toBeTruthy();
  expect(bar('Transport')).toBeTruthy();
  expect(bar('Bills')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Health, .*Opens History/ })).toBeNull();
  expect(screen.getByText('Lunch')).toBeTruthy();
  expect(screen.getByText('₹250')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'See all categories' }));
  expect(bar('Health').props.accessibilityLabel).toBe('Health, ₹200. Opens History.');
});

it('the month picker goes back to the first month and no further, and never past this month', async () => {
  await open();
  expect(screen.getByRole('button', { name: 'Next month' }).props.accessibilityState).toMatchObject({ disabled: true });

  await fireEvent.press(screen.getByRole('button', { name: 'Previous month' }));

  expect(await screen.findByText(`No spending recorded in ${monthLabel(LAST)}`)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Add expense' })).toBeNull(); // only on this month
  expect(screen.getByText('₹84,250')).toBeTruthy(); // the balance is always today's
  expect(screen.getByRole('button', { name: 'Previous month' }).props.accessibilityState).toMatchObject({ disabled: true });

  await fireEvent.press(screen.getByRole('button', { name: `${monthLabel(LAST)}. Shows this month.` }));
  expect(await screen.findByText('Spent ₹21,680')).toBeTruthy();
});

it('tapping a category opens History for that category and month', async () => {
  await open();
  await fireEvent.press(bar('Food'));

  expect(await screen.findByRole('header', { name: 'History' })).toBeTruthy();
  const { from, to } = monthRange(THIS);
  await eventually(() => expect(http.get).toHaveBeenCalledWith('/api/v1/transactions', expect.objectContaining({
    params: expect.objectContaining({ categoryId: ['food'], from, to, type: 'expense' }) })));
});

it('See all opens History for the month', async () => {
  await open();
  await fireEvent.press(screen.getByRole('button', { name: 'See all' }));

  expect(await screen.findByRole('header', { name: 'History' })).toBeTruthy();
  const { from, to } = monthRange(THIS);
  await eventually(() => expect(http.get).toHaveBeenCalledWith('/api/v1/transactions', expect.objectContaining({
    params: expect.objectContaining({ from, to }) })));
});

it('an empty month says so, with Add expense', async () => {
  await loggedIn();
  server({ summaries: {}, recent: {} });
  await renderRouter('./app', { initialUrl: '/' });

  expect(await screen.findByText('No spending recorded this month')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Add expense' })).toBeTruthy();
});

it('a waiting expense is already in Spent, Where it went and Recent', async () => {
  // Offline: 21,680 + 500 = 22,180 spent, and Food 5,500 + 500 = 6,000.
  await queue.add('u1', { entryId: 'w1', op: 'create',
    body: entry('w1', '500.00', 'food', todayIn(deviceTimeZone()), { merchant: 'Dinner', version: undefined }) });
  const [row] = await queue.list('u1');
  await queue.update(row.seq, { attempts: 1, nextAt: Date.now() + 60000 });
  await loggedIn();
  server();
  http.post.mockImplementation(async (url) => {
    if (url === '/api/v1/auth/refresh') return { data: { accessToken: 'a', refreshToken: 'r', expiresIn: 900 } };
    throw { isAxiosError: true, request: {}, response: undefined };
  });
  await renderRouter('./app', { initialUrl: '/' });

  expect(await screen.findByText('Spent ₹22,180')).toBeTruthy();
  expect(bar('Food').props.accessibilityLabel).toBe('Food, ₹6,000. Opens History.');
  const dinner = screen.getByRole('button', { name: /^Dinner, / });
  expect(within(dinner).getByText('Waiting to sync')).toBeTruthy();
  await act(async () => {});
});
