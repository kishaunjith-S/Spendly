import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';

import { deviceTimeZone, todayIn } from '../src/money/dates';
import { CATEGORIES, eventually, loggedIn } from './helpers';
import http from './mockHttp';
import { queue } from '../src/offline/queue';

/** This person's queue as [op, status, attempts]. */
const queued = async () => (await queue.list('u1')).map((r) => [r.op, r.status, r.attempts]);

const CASH = { id: 'cash1', name: 'Cash', type: 'cash', currency: 'INR', openingBalance: '0.00', openingDate: '2026-01-01',
  balance: '0.00', archived: false, defaultCash: true, canArchive: false, version: 0 };
const BANK = { ...CASH, id: 'bank1', name: 'HDFC savings', type: 'savings', defaultCash: false };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function setUp({ categories = CATEGORIES, post, offlineFromStart = false } = {}) {
  await loggedIn();
  if (offlineFromStart) {
    // Logged in on this phone before, as u1.
    await require('expo-secure-store').setItemAsync('spendly.userId', 'u1');
    const nowhere = { isAxiosError: true, request: {}, response: undefined };
    http.post.mockImplementation(async () => { throw nowhere; });
    http.get.mockImplementation(async () => { throw nowhere; });
  }
  const get = http.get.getMockImplementation();
  http.get.mockImplementation(async (url, config) => {
    if (url === '/api/v1/accounts') return { data: { accounts: [CASH, BANK], total: '0.00', cardDues: '0.00' } };
    if (url === '/api/v1/categories') return { data: { categories } };
    return get(url, config);
  });
  const before = http.post.getMockImplementation();
  http.post.mockImplementation(async (url, body) => {
    if (url === '/api/v1/transactions') {
      return post ? post(body) : { data: { ...body, amount: body.amount, version: 0, reopenedAccounts: [] } };
    }
    return before(url, body);
  });
  http.delete.mockImplementation(async () => ({ data: { reopenedAccounts: [] } }));
  await renderRouter('./app', { initialUrl: '/add' });
  await screen.findByRole('button', { name: 'Food' });
}

const saves = () => http.post.mock.calls.filter(([url]) => url === '/api/v1/transactions');

async function typeAmount(text) {
  await fireEvent.changeText(screen.getByLabelText('Amount'), text);
}

describe('quick add', () => {
  it('saves with one category tap', async () => {
    await setUp();
    await typeAmount('250');
    await fireEvent.press(screen.getByRole('button', { name: 'Food' }));

    await waitFor(() => expect(saves()).toHaveLength(1));
    const body = saves()[0][1];
    expect(body).toMatchObject({ type: 'expense', amount: '250.00', categoryId: 'food', accountId: 'cash1',
      localDate: todayIn(deviceTimeZone()), timeZone: deviceTimeZone() });
    expect(body.id).toMatch(UUID);
    expect(new Date(body.occurredAt).toISOString()).toBe(body.occurredAt);
    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
    expect(screen.getByLabelText('Amount').props.value).toBe('');
  });

  it('never saves a zero or missing amount', async () => {
    await setUp();
    for (const typed of ['', '0', '0.00', '.']) {
      await typeAmount(typed);
      await fireEvent.press(screen.getByRole('button', { name: 'Food' }));
      expect(screen.getByText('Type an amount first')).toBeTruthy();
    }
    expect(saves()).toHaveLength(0);
  });

  it('shows the most used categories first', async () => {
    await setUp({ categories: CATEGORIES.map((c) => (c.name === 'Rent' ? { ...c, recentUses: 5 } : c)) });

    const tiles = within(screen.getByTestId('quick-categories')).getAllByRole('button');
    expect(tiles.map((t) => t.props.accessibilityLabel ?? '')).toHaveLength(8);
    expect(within(tiles[0]).getByText('Rent')).toBeTruthy();
    expect(within(tiles[7]).getByText('More')).toBeTruthy();
  });

  it('undo deletes the expense it saved', async () => {
    await setUp();
    await typeAmount('250');
    await fireEvent.press(screen.getByRole('button', { name: 'Food' }));
    await waitFor(() => expect(saves()).toHaveLength(1));

    await fireEvent.press(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(http.delete).toHaveBeenCalledWith(`/api/v1/transactions/${saves()[0][1].id}`));
  });

  it('undo pressed while saving deletes once the save has finished', async () => {
    let finish;
    await setUp({ post: (body) => new Promise((resolve) => { finish = () => resolve({ data: { ...body, version: 0, reopenedAccounts: [] } }); }) });
    await typeAmount('250');
    await fireEvent.press(screen.getByRole('button', { name: 'Food' }));

    await fireEvent.press(await screen.findByRole('button', { name: 'Undo' }));
    expect(http.delete).not.toHaveBeenCalled();
    await act(async () => finish());

    await waitFor(() => expect(http.delete).toHaveBeenCalledTimes(1));
  });

  it('with More open, only the Save button saves', async () => {
    await setUp();
    await typeAmount('250');
    await fireEvent.press(screen.getByRole('button', { name: 'More detail' }));

    expect(screen.queryByTestId('quick-categories')).toBeNull();
    expect(screen.getByRole('button', { name: 'Category, Food' })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Merchant'), 'Corner Café');
    await fireEvent.press(screen.getByRole('button', { name: 'Paid by, Not set' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'UPI' }));
    expect(saves()).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Save expense' }));

    await waitFor(() => expect(saves()).toHaveLength(1));
    expect(saves()[0][1]).toMatchObject({ merchant: 'Corner Café', paymentMethod: 'upi', categoryId: 'food' });
  });

  it('records income with income categories', async () => {
    await setUp();
    await fireEvent.press(screen.getByRole('radio', { name: 'Income' }));
    await typeAmount('5000');
    await fireEvent.press(await screen.findByRole('button', { name: 'Salary' }));

    await waitFor(() => expect(saves()).toHaveLength(1));
    expect(saves()[0][1]).toMatchObject({ type: 'income', categoryId: 'salary', amount: '5000.00' });
    expect(screen.queryByRole('button', { name: 'Food' })).toBeNull();
  });

  it('saves to the queue when offline', async () => {
    await setUp({ post: async () => { throw { isAxiosError: true, request: {}, response: undefined }; } });
    await typeAmount('250');
    await fireEvent.press(screen.getByRole('button', { name: 'Food' }));

    expect(await screen.findByText('Saved')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
    expect(screen.getByLabelText('Amount').props.value).toBe('');
    expect(screen.queryByText(/You’re offline/)).toBeNull();
    await eventually(async () => expect(await queued()).toEqual([['create', 'waiting', 1]]));
    expect((await queue.list('u1'))[0].body).toMatchObject({ amount: '250.00', categoryId: 'food', accountId: 'cash1' });
  });

  it('saves offline after opening the app with no connection', async () => {
    // Flight mode from the start: the login can't be refreshed and the profile never loads.
    await setUp({ offlineFromStart: true });
    await typeAmount('99');
    await fireEvent.press(screen.getByRole('button', { name: 'Food' }));

    expect(await screen.findByText('Saved')).toBeTruthy();
    await waitFor(() => expect(saves().map(([, body]) => body.amount)).toEqual(['99.00']));
  });

  it('says when an archived account was reopened', async () => {
    await setUp({ post: async (body) => ({ data: { ...body, version: 0, reopenedAccounts: [{ id: 'old', name: 'Paytm' }] } }) });
    await typeAmount('250');
    await fireEvent.press(screen.getByRole('button', { name: 'Food' }));

    expect(await screen.findByText(/Paytm was reopened because its balance isn’t zero any more/)).toBeTruthy();
  });

  it('a double tap saves once', async () => {
    await setUp();
    await typeAmount('250');
    const food = screen.getByRole('button', { name: 'Food' });
    await act(async () => {
      fireEvent.press(food);
      fireEvent.press(food);
    });

    await waitFor(() => expect(saves()).toHaveLength(1));
    expect(screen.queryByText('Type an amount first')).toBeNull();
  });

  it('undo before any attempt leaves nothing to send', async () => {
    await setUp({ post: async () => { throw { isAxiosError: true, request: {}, response: undefined }; } });
    await typeAmount('250');
    await fireEvent.press(screen.getByRole('button', { name: 'Food' }));
    await eventually(async () => expect(await queued()).toEqual([['create', 'waiting', 1]]));
    // The first is waiting to retry, so the second hasn't been tried yet.
    await typeAmount('40');
    await fireEvent.press(screen.getByRole('button', { name: 'Food' }));
    await eventually(async () => expect(await queued()).toHaveLength(2));

    await fireEvent.press(await screen.findByRole('button', { name: 'Undo' }));

    await eventually(async () => expect((await queue.list('u1')).map((r) => r.body.amount)).toEqual(['250.00']));
    expect(saves()).toHaveLength(1);
  });

  it('undoAfterAttemptQueuesOneDelete', async () => {
    await setUp({ post: async () => { throw { isAxiosError: true, request: {}, response: undefined }; } });
    await typeAmount('250');
    await fireEvent.press(screen.getByRole('button', { name: 'Food' }));
    await eventually(async () => expect(await queued()).toEqual([['create', 'waiting', 1]]));

    await fireEvent.press(await screen.findByRole('button', { name: 'Undo' }));

    // It may have reached the server, so the create stays and one delete follows it.
    await eventually(async () => expect(await queued()).toEqual([['create', 'waiting', 1], ['delete', 'waiting', 0]]));
    expect(http.delete).not.toHaveBeenCalled();
  });

  it('uses the account chosen last time on this phone', async () => {
    await setUp();
    await fireEvent.press(screen.getByRole('button', { name: 'Account, Cash' }));
    await fireEvent.press(await screen.findByRole('button', { name: /^HDFC savings/ }));
    await typeAmount('99');
    await fireEvent.press(screen.getByRole('button', { name: 'Food' }));

    await waitFor(() => expect(saves()).toHaveLength(1));
    expect(saves()[0][1].accountId).toBe('bank1');
    expect(await require('expo-secure-store').getItemAsync('spendly.lastAccount.u1')).toBe('bank1');
  });
});
