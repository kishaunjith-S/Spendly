// Budgets (Phase 8a design): the Budgets tab, setting and removing a budget, Home's bar and banner,
// and the categories list. Figures are worked out by hand in the comments.
import { formatRupees } from '@spendly/design';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { budgetState } from '../src/budgets/math';
import { deviceTimeZone, formatDate, todayIn } from '../src/money/dates';
import { monthLabel, monthOf, shiftMonth } from '../src/money/months';
import { CATEGORIES, EMPTY_PAGE, eventually, loggedIn } from './helpers';
import http from './mockHttp';

const TODAY = todayIn(deviceTimeZone());
const THIS = monthOf(TODAY);
const LAST = shiftMonth(THIS, -1);
const CASH = { id: 'cash1', name: 'Cash', type: 'cash', currency: 'INR', openingBalance: '84250.00',
  openingDate: '2020-01-01', balance: '84250.00', archived: false, defaultCash: true, canArchive: false, version: 0 };
const nowhere = () => ({ isAxiosError: true, request: {}, response: undefined });

// This month: Food 5,500 + Rent 9,000 + Transport 6,980 = 21,480 spent. Last month: 7,150 on food, 30,000 in all.
const SUMMARY = {
  [THIS]: { month: THIS, spending: '21480.00', income: '0.00', firstMonth: LAST, categories: [
    { categoryId: 'rent', spending: '9000.00' }, { categoryId: 'transport', spending: '6980.00' },
    { categoryId: 'food', spending: '5500.00' }] },
  [LAST]: { month: LAST, spending: '30000.00', income: '0.00', firstMonth: LAST, categories: [
    { categoryId: 'food', spending: '7150.00' }] },
};

/** A server that keeps budgets as the real one does: each row starts a month. */
function server({ rows = [] } = {}) {
  const get = http.get.getMockImplementation();
  http.get.mockImplementation(async (url, config) => {
    if (url === '/api/v1/accounts') return { data: { accounts: [CASH], total: '84250.00', cardDues: '0.00' } };
    if (url === '/api/v1/categories') return { data: { categories: CATEGORIES } };
    if (url === '/api/v1/transactions/summary') return { data: SUMMARY[config.params.month] };
    if (url === '/api/v1/transactions') return { data: EMPTY_PAGE };
    if (url === '/api/v1/budgets') return { data: inForce(rows, config.params.month) };
    return get(url, config);
  });
  http.put.mockImplementation(async (url, body) => {
    if (url !== '/api/v1/budgets') throw new Error(`Unexpected PUT ${url}`);
    rows.splice(0, rows.length, ...rows.filter((r) => r.categoryId !== body.categoryId || r.startMonth < body.startMonth),
      body);
    return { data: inForce(rows, body.startMonth) };
  });
  return rows;
}

function inForce(rows, month) {
  const latest = new Map();
  for (const r of [...rows].sort((a, b) => (a.startMonth < b.startMonth ? -1 : 1))) {
    if (r.startMonth <= month) latest.set(r.categoryId, r);
  }
  const live = [...latest.values()].filter((r) => r.amount);
  return { month, overall: live.find((r) => !r.categoryId) ?? null, categories: live.filter((r) => r.categoryId) };
}

async function open(url, rows) {
  await loggedIn();
  const kept = server({ rows });
  await renderRouter('./app', { initialUrl: url });
  return kept;
}

it('with no budgets, offers to set one, using last month as a guide', async () => {
  const rows = await open('/budgets', []);
  expect(await screen.findByText('Decide what’s enough')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: 'Set a budget' }));
  expect(await screen.findByRole('header', { name: 'Monthly budget' })).toBeTruthy();
  expect(await screen.findByText(`You spent ₹30,000 in total in ${monthLabel(LAST)}.`)).toBeTruthy();
  expect(screen.getByText('This carries on each month until you change it. Earlier months keep their own budgets.'))
    .toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Monthly limit'), '35,000');
  await fireEvent.press(screen.getByRole('button', { name: 'Save budget' }));

  await eventually(() => expect(rows).toEqual([{ categoryId: null, amount: '35000.00', startMonth: THIS }]));
  expect(await screen.findByText('₹13,520')).toBeTruthy(); // 35,000 − 21,480
  expect(screen.getByText('left of ₹35,000')).toBeTruthy();
});

it('shows what’s left, about how much a day, and each category budget', async () => {
  await open('/budgets', [{ categoryId: null, amount: '35000.00', startMonth: LAST },
    { categoryId: 'food', amount: '8000.00', startMonth: THIS }]);

  expect(await screen.findByText('₹13,520')).toBeTruthy();
  const { perDay, until } = budgetState('35000.00', '21480.00', TODAY); // checked by hand in budget-math
  expect(screen.getByText(`You can spend about ${formatRupees(perDay)} a day until ${formatDate(until)}.`))
    .toBeTruthy();
  expect(screen.getByRole('button', { name: 'Food, ₹5,500 of ₹8,000. Change the budget.' })).toBeTruthy();
});

it('says the amount over, without blame', async () => {
  await open('/budgets', [{ categoryId: null, amount: '20000.00', startMonth: THIS }]);
  // 21,480 − 20,000 = 1,480 over.
  expect(await screen.findByText('₹1,480 over')).toBeTruthy();
  expect(screen.queryByText(/a day until/)).toBeNull();
});

it('a category budget starts from last month’s spending on it, and can be removed', async () => {
  const rows = await open('/budgets', [{ categoryId: 'food', amount: '8000.00', startMonth: THIS }]);
  await fireEvent.press(await screen.findByRole('button', { name: 'Food, ₹5,500 of ₹8,000. Change the budget.' }));

  expect(await screen.findByRole('header', { name: 'Food budget' })).toBeTruthy();
  expect(await screen.findByText(`You spent ₹7,150 on food in ${monthLabel(LAST)}.`)).toBeTruthy();
  expect(screen.getByLabelText('Monthly limit').props.value).toBe('8000');
  await fireEvent.press(screen.getByRole('button', { name: 'Remove budget' }));

  await eventually(() => expect(rows).toEqual([{ categoryId: 'food', amount: null, startMonth: THIS }]));
});

it('setting a budget offline says it needs a connection', async () => {
  await open('/budget?category=overall', []);
  http.put.mockImplementation(async () => { throw nowhere(); });
  await fireEvent.changeText(await screen.findByLabelText('Monthly limit'), '35000');
  await fireEvent.press(screen.getByRole('button', { name: 'Save budget' }));

  expect(await screen.findByText('You’re offline. Budgets need a connection.')).toBeTruthy();
});

it('Home shows the budget bar, or a banner when there’s none', async () => {
  await open('/', [{ categoryId: null, amount: '35000.00', startMonth: THIS }]);
  expect(await screen.findByText('Spent ₹21,480')).toBeTruthy();
  expect(screen.getByText('of ₹35,000')).toBeTruthy();
  expect(screen.getByText('₹13,520 left')).toBeTruthy();
});

it('Home without a budget invites one', async () => {
  await open('/', []);
  expect(await screen.findByText('Set a monthly budget to see what’s left to spend.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Set budget' }));
  expect(await screen.findByRole('header', { name: 'Monthly budget' })).toBeTruthy();
});

it('the categories list says which have a budget', async () => {
  await open('/categories', [{ categoryId: 'food', amount: '8000.00', startMonth: THIS }]);
  expect(await screen.findByRole('button', { name: 'Food, ₹8,000 budget' })).toBeTruthy();
});
