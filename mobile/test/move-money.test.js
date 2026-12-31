import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { deviceTimeZone, todayIn } from '../src/money/dates';
import { loggedIn } from './helpers';
import http from './mockHttp';

const account = (id, name, type, balance, extra = {}) => ({ id, name, type, currency: 'INR', openingBalance: balance,
  openingDate: '2026-01-01', balance, archived: false, defaultCash: type === 'cash', canArchive: false, version: 0,
  ...extra });
const SAVINGS = account('sav1', 'Savings account', 'savings', '86300.00');
const CASH = account('cash1', 'Cash', 'cash', '2450.00');
const CARD = account('card1', 'Credit card', 'credit_card', '-6000.00');
const TODAY = todayIn(deviceTimeZone());

const MOVE = { id: 't9', type: 'transfer', amount: '2000.00', categoryId: null, accountId: null,
  fromAccountId: 'sav1', toAccountId: 'cash1', occurredAt: new Date().toISOString(), localDate: TODAY,
  timeZone: 'Asia/Kolkata', merchant: null, description: null, paymentMethod: null, notes: null, version: 3,
  reopenedAccounts: [] };

async function open(url, { accounts = [SAVINGS, CASH, CARD], post } = {}) {
  await loggedIn();
  const get = http.get.getMockImplementation();
  http.get.mockImplementation(async (path, config) => {
    if (path === '/api/v1/accounts') return { data: { accounts, total: '0.00', cardDues: '0.00' } };
    if (path === '/api/v1/transactions/t9') return { data: MOVE };
    const one = accounts.find((a) => path === `/api/v1/accounts/${a.id}`);
    if (one) return { data: one };
    return get(path, config);
  });
  const refresh = http.post.getMockImplementation();
  http.post.mockImplementation(async (path, body) => {
    if (path === '/api/v1/transactions') return post ? post(body) : { status: 201, data: { ...MOVE, ...body } };
    return refresh(path, body);
  });
  http.put.mockImplementation(async (path, body) => ({ data: { ...MOVE, ...body, version: 4 } }));
  http.delete.mockImplementation(async () => ({ data: { reopenedAccounts: [] } }));
  await renderRouter('./app', { initialUrl: url });
}

const saves = () => http.post.mock.calls.filter(([path]) => path === '/api/v1/transactions');

describe('moving money', () => {
  it('moves money and shows the balances afterwards', async () => {
    await open('/move-money');
    expect(await screen.findByRole('header', { name: 'Move money' })).toBeTruthy();
    await screen.findByLabelText('Amount');
    expect(screen.getByRole('button', { name: /^From, Savings account/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^To, Cash/ })).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Amount'), '2000');

    expect(screen.getByText('was ₹86,300')).toBeTruthy();
    expect(screen.getByText('₹84,300')).toBeTruthy();
    expect(screen.getByText('was ₹2,450')).toBeTruthy();
    expect(screen.getByText('₹4,450')).toBeTruthy();
    expect(screen.getByText('This isn’t counted as spending.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Move ₹2,000' }));

    await waitFor(() => expect(saves()).toHaveLength(1));
    const body = saves()[0][1];
    expect(body).toMatchObject({ type: 'transfer', amount: '2000.00', fromAccountId: 'sav1', toAccountId: 'cash1',
      localDate: TODAY });
    expect(body.categoryId).toBeUndefined();
    expect(body.accountId).toBeUndefined();
    expect(body.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await screen.findByText('Moved')).toBeTruthy();
  });

  it('starts from the account with the most money, even when Cash is listed first', async () => {
    await open('/move-money', { accounts: [CASH, CARD, SAVINGS] });
    await screen.findByLabelText('Amount');
    expect(screen.getByRole('button', { name: /^From, Savings account/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^To, Cash/ })).toBeTruthy();
  });

  it('starts a card bill with the card already chosen', async () => {
    await open('/move-money?to=card1&bill=1');
    expect(await screen.findByRole('header', { name: 'Pay card bill' })).toBeTruthy();
    await screen.findByLabelText('Amount');
    expect(screen.getByRole('button', { name: /^To, Credit card/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^From, Savings account/ })).toBeTruthy();
    expect(screen.getByText('Records a payment you’ve made. Your card purchases are already counted.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Amount'), '6000');
    expect(screen.getByText('was −₹6,000')).toBeTruthy();
    expect(screen.getByText('₹0')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Record payment' }));

    await waitFor(() => expect(saves()).toHaveLength(1));
    expect(saves()[0][1]).toMatchObject({ fromAccountId: 'sav1', toAccountId: 'card1', amount: '6000.00' });
    expect(await screen.findByText('Payment recorded')).toBeTruthy();
  });

  it('refuses the same account twice', async () => {
    await open('/move-money');
    await screen.findByRole('header', { name: 'Move money' });
    await screen.findByLabelText('Amount');
    await fireEvent.changeText(screen.getByLabelText('Amount'), '100');
    await fireEvent.press(screen.getByRole('button', { name: /^To, Cash/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Savings account, Savings' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Move ₹100' }));

    expect(await screen.findByText('Choose two different accounts.')).toBeTruthy();
    expect(saves()).toHaveLength(0);
  });

  it('needs an amount', async () => {
    await open('/move-money');
    await screen.findByRole('header', { name: 'Move money' });
    await screen.findByLabelText('Amount');
    await fireEvent.press(screen.getByRole('button', { name: 'Move money' }));
    expect(await screen.findByText('Enter an amount above zero.')).toBeTruthy();
    expect(saves()).toHaveLength(0);
  });

  it('needs two open accounts', async () => {
    await open('/move-money', { accounts: [CASH, account('old', 'Old wallet', 'wallet', '0.00', { archived: true })] });
    expect(await screen.findByText('Add another account first.')).toBeTruthy();
    expect(screen.queryByLabelText('Amount')).toBeNull();
    expect(screen.getByRole('button', { name: 'Add account' })).toBeTruthy();
  });

  it('keeps what was typed when there is no connection', async () => {
    await open('/move-money', { post: async () => { throw { isAxiosError: true, request: {}, response: undefined }; } });
    await screen.findByRole('header', { name: 'Move money' });
    await screen.findByLabelText('Amount');
    await fireEvent.changeText(screen.getByLabelText('Amount'), '2000');
    await fireEvent.press(screen.getByRole('button', { name: 'Move ₹2,000' }));

    expect(await screen.findByText('You’re offline. Moving money needs a connection.')).toBeTruthy();
    expect(screen.getByLabelText('Amount').props.value).toBe('2000');
  });

  it('retries with the same ID after no answer', async () => {
    let calls = 0;
    await open('/move-money', { post: async (body) => {
      calls += 1;
      if (calls === 1) throw { isAxiosError: true, request: {}, response: undefined };
      return { status: 200, data: { ...MOVE, ...body } };
    } });
    await screen.findByRole('header', { name: 'Move money' });
    await screen.findByLabelText('Amount');
    await fireEvent.changeText(screen.getByLabelText('Amount'), '2000');
    await fireEvent.press(screen.getByRole('button', { name: 'Move ₹2,000' }));
    await screen.findByText('You’re offline. Moving money needs a connection.');
    await fireEvent.press(screen.getByRole('button', { name: 'Move ₹2,000' }));

    await waitFor(() => expect(saves()).toHaveLength(2));
    expect(saves()[1][1].id).toBe(saves()[0][1].id);
  });
});

describe('editing a transfer', () => {
  it('uses the same form and leaves the saved transfer out of the balances', async () => {
    // The balances already include the saved ₹2,000 move from Savings to Cash.
    await open('/transaction/t9', { accounts: [SAVINGS, CASH, CARD] });
    expect(await screen.findByRole('header', { name: 'Edit transfer' })).toBeTruthy();
    expect(screen.queryByRole('radio', { name: 'Expense' })).toBeNull();
    expect(screen.getByText('was ₹88,300')).toBeTruthy();
    expect(screen.getByText('₹86,300')).toBeTruthy();
    expect(screen.getByText('was ₹450')).toBeTruthy();
    expect(screen.getByText('₹2,450')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Amount'), '2500');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(http.put).toHaveBeenCalledTimes(1));
    expect(http.put.mock.calls[0][1]).toMatchObject({ type: 'transfer', amount: '2500.00', fromAccountId: 'sav1',
      toAccountId: 'cash1', version: 3 });
  });

  it('asks before deleting a transfer', async () => {
    await open('/transaction/t9');
    await screen.findByRole('header', { name: 'Edit transfer' });
    await fireEvent.press(screen.getByRole('button', { name: 'Delete transfer' }));
    expect(await screen.findByText('Delete this transfer?')).toBeTruthy();
    expect(http.delete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith('/api/v1/transactions/t9'));
  });
});

describe('the ways in', () => {
  it('Accounts has Move money', async () => {
    await open('/accounts');
    await fireEvent.press(await screen.findByRole('button', { name: 'Move money' }));
    expect(await screen.findByRole('header', { name: 'Move money' })).toBeTruthy();
    await screen.findByLabelText('Amount');
  });

  it('a credit card has Pay card bill', async () => {
    await open('/account/card1');
    await fireEvent.press(await screen.findByRole('button', { name: 'Pay card bill' }));
    expect(await screen.findByRole('header', { name: 'Pay card bill' })).toBeTruthy();
    await screen.findByLabelText('Amount');
  });
});
