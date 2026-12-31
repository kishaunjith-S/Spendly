import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { deviceTimeZone, todayIn } from '../src/money/dates';
import { CATEGORIES, loggedIn } from './helpers';
import http from './mockHttp';

const CASH = { id: 'cash1', name: 'Cash', type: 'cash', currency: 'INR', openingBalance: '0.00', openingDate: '2026-01-01',
  balance: '-250.00', archived: false, defaultCash: true, canArchive: false, version: 0 };
const TODAY = todayIn(deviceTimeZone());
const LUNCH = { id: 't1', type: 'expense', amount: '250.00', categoryId: 'food', accountId: 'cash1',
  occurredAt: new Date().toISOString(), localDate: TODAY, timeZone: 'Asia/Kolkata', merchant: 'Corner Café',
  description: null, paymentMethod: 'upi', notes: null, version: 0, reopenedAccounts: [] };

const problem = (status, code, title) => ({ isAxiosError: true,
  response: { status, data: { code, title, detail: '', errors: [] }, headers: {} } });

async function open(transaction = LUNCH, { put } = {}) {
  await loggedIn();
  const get = http.get.getMockImplementation();
  http.get.mockImplementation(async (url, config) => {
    if (url === '/api/v1/transactions/t1') return { data: transaction };
    if (url === '/api/v1/accounts') return { data: { accounts: [CASH], total: '-250.00', cardDues: '0.00' } };
    return get(url, config);
  });
  http.put.mockImplementation(async (url, body) => (put ? put(body) : { data: { ...transaction, ...body, version: 1 } }));
  http.delete.mockImplementation(async () => ({ data: { reopenedAccounts: [] } }));
  await renderRouter('./app', { initialUrl: '/transaction/t1' });
  await screen.findByRole('header', { name: 'Edit expense' });
}

const puts = () => http.put.mock.calls;
const reads = () => http.get.mock.calls.filter(([url]) => url === '/api/v1/transactions/t1');

describe('editing a transaction', () => {
  it('saves the change with the version it edited', async () => {
    await open();
    expect(screen.getByLabelText('Amount').props.value).toBe('250');
    expect(screen.getByLabelText('Merchant').props.value).toBe('Corner Café');

    await fireEvent.changeText(screen.getByLabelText('Amount'), '300');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(puts()).toHaveLength(1));
    expect(puts()[0][0]).toBe('/api/v1/transactions/t1');
    expect(puts()[0][1]).toMatchObject({ amount: '300.00', version: 0, type: 'expense', categoryId: 'food',
      accountId: 'cash1', merchant: 'Corner Café', paymentMethod: 'upi' });
  });

  it('explains when the date is before the starting balance', async () => {
    await open({ ...LUNCH, localDate: '2025-12-01', occurredAt: '2025-12-01T07:00:00Z' });
    expect(screen.getByText('This is from before your starting balance, so today’s balance won’t change.')).toBeTruthy();
  });

  it('says nothing about it for a date after the starting balance', async () => {
    await open();
    expect(screen.queryByText(/before your starting balance/)).toBeNull();
  });

  it('asks before deleting', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete expense' }));
    expect(http.delete).not.toHaveBeenCalled();
    expect(await screen.findByText('Delete this expense?')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(http.delete).toHaveBeenCalledTimes(1));
    expect(http.delete).toHaveBeenCalledWith('/api/v1/transactions/t1');
    expect(await screen.findByText('Deleted')).toBeTruthy();
  });

  it('reloads when someone else changed it first', async () => {
    await open(LUNCH, { put: async () => { throw problem(409, 'conflict', 'This changed somewhere else'); } });
    await fireEvent.changeText(screen.getByLabelText('Amount'), '300');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('This changed somewhere else. We’ve loaded the latest version.')).toBeTruthy();
    await waitFor(() => expect(reads().length).toBeGreaterThanOrEqual(2));
  });

  it('refuses a zero amount without asking the server', async () => {
    await open();
    await fireEvent.changeText(screen.getByLabelText('Amount'), '0');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Enter an amount above zero.')).toBeTruthy();
    expect(puts()).toHaveLength(0);
  });

  it('calls income income', async () => {
    await loggedIn();
    const get = http.get.getMockImplementation();
    http.get.mockImplementation(async (url, config) => (url === '/api/v1/transactions/t1'
      ? { data: { ...LUNCH, type: 'income', categoryId: 'salary' } } : get(url, config)));
    await renderRouter('./app', { initialUrl: '/transaction/t1' });

    expect(await screen.findByRole('header', { name: 'Edit income' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete income' })).toBeTruthy();
  });

  it('still shows a category that was archived', async () => {
    await loggedIn();
    const all = CATEGORIES.map((c) => (c.id === 'food' ? { ...c, archived: true } : c));
    http.get.mockImplementation(async (url, config) => {
      if (url === '/api/v1/me') return { data: { id: 'u1', name: 'Meera', email: 'meera@example.test', timeZone: 'Asia/Kolkata', emailVerified: true } };
      if (url === '/api/v1/categories') return { data: { categories: config?.params?.includeArchived ? all : all.filter((c) => !c.archived) } };
      if (url === '/api/v1/transactions/t1') return { data: LUNCH };
      if (url === '/api/v1/accounts') return { data: { accounts: [CASH], total: '-250.00', cardDues: '0.00' } };
      return { data: {} };
    });
    await renderRouter('./app', { initialUrl: '/transaction/t1' });
    await screen.findByRole('header', { name: 'Edit expense' });

    expect(await screen.findByRole('button', { name: /^Category, Food/ })).toBeTruthy();
  });
});
