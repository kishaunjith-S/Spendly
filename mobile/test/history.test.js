import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { deviceTimeZone, todayIn } from '../src/money/dates';
import { CATEGORIES, loggedIn } from './helpers';
import http from './mockHttp';

const CASH = { id: 'cash1', name: 'Cash', type: 'cash', currency: 'INR', openingBalance: '0.00', openingDate: '2026-01-01',
  balance: '0.00', archived: false, defaultCash: true, canArchive: false, version: 0 };
const TODAY = todayIn(deviceTimeZone());

const tx = (id, fields) => ({ id, type: 'expense', amount: '250.00', categoryId: 'food', accountId: 'cash1',
  occurredAt: `${fields.localDate ?? TODAY}T06:30:00Z`, localDate: TODAY, timeZone: 'Asia/Kolkata', merchant: null,
  description: null, paymentMethod: null, notes: null, version: 0, reopenedAccounts: [], ...fields });

const LUNCH = tx('t1', { merchant: 'Corner Café' });
const METRO = tx('t2', { amount: '40.00', categoryId: 'transport' });
const PAY = tx('t3', { type: 'income', amount: '5000.00', categoryId: 'salary', localDate: '2026-11-27' });

async function withHistory(pages) {
  await loggedIn();
  const get = http.get.getMockImplementation();
  http.get.mockImplementation(async (url, config) => {
    if (url === '/api/v1/transactions') return { data: pages[config?.params?.page ?? 0] };
    if (url === '/api/v1/accounts') return { data: { accounts: [CASH, SAVINGS], total: '0.00', cardDues: '0.00' } };
    return get(url, config);
  });
}

const SAVINGS = { ...CASH, id: 'sav1', name: 'Savings', type: 'savings', defaultCash: false };
const MOVE = tx('t4', { type: 'transfer', amount: '2000.00', categoryId: null, accountId: null,
  fromAccountId: 'sav1', toAccountId: 'cash1' });

const page = (n, items, hasMore, dayTotals) => ({ items, page: n, size: 50, hasMore, dayTotals });

describe('History', () => {
  it('groups by day with each day’s spending', async () => {
    await withHistory([page(0, [LUNCH, METRO, PAY], false, [
      { date: TODAY, spending: '290.00', income: '0.00' },
      { date: '2026-11-27', spending: '0.00', income: '5000.00' },
    ])]);
    await renderRouter('./app', { initialUrl: '/history' });

    expect(await screen.findByText('Today')).toBeTruthy();
    expect(screen.getByText('₹290')).toBeTruthy();
    expect(screen.getByText(/27 Nov/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Corner Café, Food, Cash, ₹250/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Transport, Transport, Cash, ₹40/ })).toBeTruthy();
  });

  it('marks income in words, not only colour', async () => {
    await withHistory([page(0, [PAY], false, [{ date: '2026-11-27', spending: '0.00', income: '5000.00' }])]);
    await renderRouter('./app', { initialUrl: '/history' });

    expect(await screen.findByRole('button', { name: /Salary, Salary, Cash, income, \+₹5,000/ })).toBeTruthy();
    expect(screen.getByText('+₹5,000')).toBeTruthy();
  });

  it('loads the next page at the end of the list', async () => {
    await withHistory([
      page(0, [LUNCH], true, [{ date: TODAY, spending: '290.00', income: '0.00' }]),
      page(1, [METRO], false, [{ date: TODAY, spending: '290.00', income: '0.00' }]),
    ]);
    await renderRouter('./app', { initialUrl: '/history' });
    await screen.findByText('Corner Café');

    await fireEvent(screen.getByTestId('history-list'), 'endReached');

    expect(await screen.findByRole('button', { name: /^Transport, Transport/ })).toBeTruthy();
    expect(http.get).toHaveBeenCalledWith('/api/v1/transactions', expect.objectContaining({ params: { page: 1, size: 50, sort: 'newest' } }));
  });

  it('opens a transaction when its row is pressed', async () => {
    await withHistory([page(0, [LUNCH], false, [{ date: TODAY, spending: '250.00', income: '0.00' }])]);
    const router = await renderRouter('./app', { initialUrl: '/history' });

    await fireEvent.press(await screen.findByRole('button', { name: /^Corner Café/ }));

    await waitFor(() => expect(screen).toHavePathname('/transaction/t1'));
    void router;
  });

  it('still shows the empty state with nothing recorded', async () => {
    await withHistory([page(0, [], false, [])]);
    await renderRouter('./app', { initialUrl: '/history' });

    expect(await screen.findByText('Nothing here yet')).toBeTruthy();
  });

  it('shows a transfer as from → to, never as spending', async () => {
    await withHistory([page(0, [MOVE], false, [{ date: TODAY, spending: '0.00', income: '0.00' }])]);
    await renderRouter('./app', { initialUrl: '/history' });

    expect(await screen.findByText('Savings → Cash')).toBeTruthy();
    expect(screen.getByText('Transfer')).toBeTruthy();
    expect(screen.getByText('₹2,000')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Savings to Cash, transfer, ₹2,000' })).toBeTruthy();
  });
});

void CATEGORIES;
