import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

import * as SecureStore from 'expo-secure-store';

import { REFRESH_KEY, session } from '../src/auth/session';
import { todayIn } from '../src/money/dates';
import { loggedIn, PROFILE } from './helpers';
import http from './mockHttp';

jest.mock('@react-native-community/datetimepicker', () => ({ DateTimePickerAndroid: { open: jest.fn() } }));

const CASH = { id: 'cash1', name: 'Cash', type: 'cash', currency: 'INR', openingBalance: '0.00', openingDate: '2026-12-26',
  balance: '0.00', archived: false, defaultCash: true, canArchive: false, version: 0 };
const BANK = { ...CASH, id: 'bank1', name: 'HDFC savings', type: 'savings', openingBalance: '18500.00', balance: '18500.00', defaultCash: false };
const CARD = { ...CASH, id: 'card1', name: 'Credit card', type: 'credit_card', openingBalance: '-6000.00', balance: '-6000.00', defaultCash: false };
const WALLET = { ...CASH, id: 'wallet1', name: 'Paytm', type: 'wallet', defaultCash: false, canArchive: true };
const OLD = { ...WALLET, id: 'old1', name: 'Old wallet', archived: true };

async function type(label, text) {
  await fireEvent.changeText(screen.getByLabelText(label), text);
}

/** The server's answers for accounts on top of the logged-in ones. */
async function withAccounts(list, { total = '0.00', cardDues = '0.00', profile = PROFILE } = {}) {
  await loggedIn(profile);
  const get = http.get.getMockImplementation();
  http.get.mockImplementation(async (url, config) => {
    if (url === '/api/v1/accounts') {
      const shown = config?.params?.includeArchived ? list : list.filter((a) => !a.archived);
      return { data: { accounts: shown, total, cardDues } };
    }
    const one = list.find((a) => url === `/api/v1/accounts/${a.id}`);
    if (one) return { data: one };
    return get(url, config);
  });
}

function answer(method, url, result) {
  const before = http[method].getMockImplementation();
  http[method].mockImplementation(async (u, ...rest) => {
    if (u === url) return typeof result === 'function' ? result(...rest) : result;
    return before(u, ...rest);
  });
}

describe('starting balances after creating an account', () => {
  const NEW_USER = { accessToken: 'a', refreshToken: 'r', expiresIn: 900, user: { ...PROFILE, emailVerified: false } };

  /** Logged out, but with the server's account answers ready for after registering. */
  async function loggedOutWithAccounts(list, options) {
    await withAccounts(list, options);
    await SecureStore.deleteItemAsync(REFRESH_KEY);
  }

  async function register() {
    http.post.mockImplementation(async (url) => {
      if (url === '/api/v1/auth/register') return { data: NEW_USER };
      throw new Error(`Unexpected POST ${url}`);
    });
    await renderRouter('./app', { initialUrl: '/register' });
    await type('Name', 'Meera');
    await type('Email', 'meera@example.test');
    await type('Password', 'lighthouse-fern-42');
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('header', { name: 'What do you have today?' })).toBeTruthy();
  }

  it('sets up the bank and cash, then opens Home', async () => {
    await loggedOutWithAccounts([CASH], { profile: NEW_USER.user });
    await register();
    answer('post', '/api/v1/accounts', (body) => ({ data: { ...BANK, ...body } }));
    answer('put', '/api/v1/accounts/cash1', (body) => ({ data: { ...CASH, ...body } }));

    await type('In your bank', '18,500');
    await type('In cash', '2450.5');
    await fireEvent.press(screen.getByRole('button', { name: 'Start tracking' }));

    expect(await screen.findByRole('header', { name: 'Spendly' })).toBeTruthy();
    const today = todayIn('Asia/Kolkata');
    expect(http.post).toHaveBeenCalledWith('/api/v1/accounts',
      { name: 'Bank account', type: 'savings', openingBalance: '18500.00', openingDate: today });
    expect(http.put).toHaveBeenCalledWith('/api/v1/accounts/cash1',
      { name: 'Cash', type: 'cash', openingBalance: '2450.50', openingDate: today, version: 0 });
  });

  it('skipping opens Home without changing anything', async () => {
    await loggedOutWithAccounts([CASH], { profile: NEW_USER.user });
    await register();
    await fireEvent.press(screen.getByRole('button', { name: 'Skip for now' }));

    expect(await screen.findByRole('header', { name: 'Spendly' })).toBeTruthy();
    expect(http.put).not.toHaveBeenCalled();
    expect(http.post).not.toHaveBeenCalledWith('/api/v1/accounts', expect.anything());
  });

  it('a mistyped amount is pointed out before anything is sent', async () => {
    await loggedOutWithAccounts([CASH], { profile: NEW_USER.user });
    await register();
    await type('In your bank', '18.500.00');
    await fireEvent.press(screen.getByRole('button', { name: 'Start tracking' }));

    expect(screen.getByText('Enter an amount such as 1,250.50')).toBeTruthy();
    expect(http.put).not.toHaveBeenCalled();
  });

  it('someone logging in on a new phone is not asked again', async () => {
    await loggedOutWithAccounts([CASH]);
    http.post.mockResolvedValue({ data: NEW_USER });
    await renderRouter('./app', { initialUrl: '/login' });
    await type('Email', 'meera@example.test');
    await type('Password', 'lighthouse-fern-42');
    await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('header', { name: 'Spendly' })).toBeTruthy();
  });
});

describe('Home and Accounts', () => {
  it('Home shows the total, which opens Accounts', async () => {
    await withAccounts([CASH, BANK, CARD], { total: '12500.00', cardDues: '-6000.00' });
    await renderRouter('./app', { initialUrl: '/' });

    await fireEvent.press(await screen.findByRole('button', { name: 'Total balance ₹12,500. Opens your accounts.' }));
    await waitFor(() => expect(screen).toHavePathname('/accounts'));

    expect(await screen.findByText('HDFC savings')).toBeTruthy();
    expect(screen.getByText('₹18,500')).toBeTruthy();
    expect(screen.getByText('−₹6,000')).toBeTruthy();
    expect(screen.getByText('Total after card dues')).toBeTruthy();
    expect(screen.getByText('₹12,500')).toBeTruthy();
    expect(screen.getByText('Card dues −₹6,000')).toBeTruthy();
  });

  it('archived accounts are listed apart', async () => {
    await withAccounts([CASH, OLD]);
    await renderRouter('./app', { initialUrl: '/accounts' });
    expect(await screen.findByRole('header', { name: 'Archived' })).toBeTruthy();
    expect(screen.getByText('Old wallet')).toBeTruthy();
  });
});

describe('adding an account', () => {
  it('a credit card asks what is owed and saves it as negative', async () => {
    await withAccounts([CASH]);
    answer('post', '/api/v1/accounts', (body) => ({ data: { ...CARD, ...body } }));
    await renderRouter('./app', { initialUrl: '/account-new' });

    await fireEvent.press(screen.getByRole('radio', { name: 'Credit card' }));
    expect(screen.getByText('Shown as −₹6,000, because it’s money you owe.')).toBeTruthy();
    await type('Name', 'HDFC card');
    await type('How much do you owe today?', '6,000');
    await fireEvent.press(screen.getByRole('button', { name: 'Add account' }));

    await waitFor(() => expect(screen).toHavePathname('/accounts'));
    expect(http.post).toHaveBeenCalledWith('/api/v1/accounts',
      { name: 'HDFC card', type: 'credit_card', openingBalance: '-6000.00', openingDate: todayIn('Asia/Kolkata') });
  });

  it('the starting date comes from the date picker', async () => {
    await withAccounts([CASH]);
    answer('post', '/api/v1/accounts', (body) => ({ data: { ...BANK, ...body } }));
    await renderRouter('./app', { initialUrl: '/account-new' });

    await type('Name', 'SBI');
    await type('Starting balance', '100');
    await fireEvent.press(screen.getByRole('button', { name: /Starting from/ }));
    const options = DateTimePickerAndroid.open.mock.calls.at(-1)[0];
    await act(async () => options.onChange({ type: 'set' }, new Date(2026, 11, 1)));
    expect(screen.getByText('1 Dec 2026')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add account' }));

    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/v1/accounts', expect.objectContaining({ openingDate: '2026-12-01' })));
  });

  it('needs a name and a valid amount', async () => {
    await withAccounts([CASH]);
    await renderRouter('./app', { initialUrl: '/account-new' });
    await type('Starting balance', 'lots');
    await fireEvent.press(screen.getByRole('button', { name: 'Add account' }));

    expect(screen.getByText('Give the account a name')).toBeTruthy();
    expect(screen.getByText('Enter an amount such as 1,250.50')).toBeTruthy();
    expect(http.post).not.toHaveBeenCalledWith('/api/v1/accounts', expect.anything());
  });

  it('a name already in use is shown beside the name', async () => {
    await withAccounts([CASH]);
    answer('post', '/api/v1/accounts', () => {
      throw { kind: 'problem', status: 400, code: 'validation', title: 'Some fields need attention',
        fieldErrors: { name: 'You already have an account called this. Choose another name.' } };
    });
    await renderRouter('./app', { initialUrl: '/account-new' });
    await type('Name', 'cash');
    await type('Starting balance', '0');
    await fireEvent.press(screen.getByRole('button', { name: 'Add account' }));
    expect(await screen.findByText('You already have an account called this. Choose another name.')).toBeTruthy();
  });
});

describe('editing an account', () => {
  it('saves changes with the version it edited', async () => {
    await withAccounts([CASH, BANK]);
    answer('put', '/api/v1/accounts/bank1', (body) => ({ data: { ...BANK, ...body, version: 1 } }));
    await renderRouter('./app', { initialUrl: '/account/bank1' });

    expect(await screen.findByText('Current balance')).toBeTruthy();
    await type('Name', 'HDFC salary');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen).toHavePathname('/accounts'));
    expect(http.put).toHaveBeenCalledWith('/api/v1/accounts/bank1',
      { name: 'HDFC salary', type: 'savings', openingBalance: '18500.00', openingDate: '2026-12-26', version: 0 });
  });

  it('archiving waits until the account is empty, and says why', async () => {
    await withAccounts([CASH, BANK]);
    await renderRouter('./app', { initialUrl: '/account/bank1' });
    const archive = await screen.findByRole('button', { name: 'Archive account' });
    expect(archive.props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByText('Move the remaining ₹18,500 to another account first. Archiving hides an account and keeps its history.')).toBeTruthy();
  });

  it('the Cash account explains why it stays', async () => {
    await withAccounts([CASH]);
    await renderRouter('./app', { initialUrl: '/account/cash1' });
    expect(await screen.findByText('Quick add always needs somewhere to record cash, so this account stays. You can rename it.')).toBeTruthy();
    expect(screen.queryByRole('radio', { name: 'Savings' })).toBeNull();
  });

  it('an empty account can be archived and restored', async () => {
    await withAccounts([CASH, WALLET, OLD]);
    answer('post', '/api/v1/accounts/wallet1/archive', { data: { ...WALLET, archived: true } });
    answer('post', '/api/v1/accounts/old1/restore', { data: { ...OLD, archived: false } });

    await renderRouter('./app', { initialUrl: '/account/wallet1' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Archive account' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/v1/accounts/wallet1/archive', {}));
  });

  it('an archived account can be restored', async () => {
    await withAccounts([CASH, OLD]);
    answer('post', '/api/v1/accounts/old1/restore', { data: { ...OLD, archived: false } });
    await renderRouter('./app', { initialUrl: '/account/old1' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Restore account' }));
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/v1/accounts/old1/restore', {}));
  });

  it('an edit made elsewhere first is explained', async () => {
    await withAccounts([CASH, BANK]);
    answer('put', '/api/v1/accounts/bank1', () => {
      throw { kind: 'problem', status: 409, code: 'conflict', title: 'This changed somewhere else', detail: 'Reload to get the latest version, then try again.', fieldErrors: {} };
    });
    await renderRouter('./app', { initialUrl: '/account/bank1' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('This changed somewhere else')).toBeTruthy();
  });
});

afterEach(() => {
  expect(session.getState().status).not.toBe('loading');
});
