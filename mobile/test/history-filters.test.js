import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { deviceTimeZone, todayIn } from '../src/money/dates';
import { loggedIn } from './helpers';
import http from './mockHttp';

jest.mock('@react-native-community/datetimepicker', () => ({ DateTimePickerAndroid: { open: jest.fn() } }));

const CASH = { id: 'cash1', name: 'Cash', type: 'cash', currency: 'INR', openingBalance: '0.00', openingDate: '2026-01-01',
  balance: '0.00', archived: false, defaultCash: true, canArchive: false, version: 0 };
const TODAY = todayIn(deviceTimeZone());
const tx = (id, fields) => ({ id, type: 'expense', amount: '250.00', categoryId: 'food', accountId: 'cash1',
  fromAccountId: null, toAccountId: null, occurredAt: `${TODAY}T06:30:00Z`, localDate: TODAY, timeZone: 'Asia/Kolkata',
  merchant: null, description: null, paymentMethod: null, notes: null, version: 0, reopenedAccounts: [], ...fields });
const LUNCH = tx('t1', { merchant: 'Corner Café' });
const RENT = tx('t2', { amount: '9000.00', categoryId: 'rent', localDate: '2026-11-27' });

/** History answers with these items unless the request has a search or filter, which find nothing. */
async function open({ count = 3, found = [] } = {}) {
  await loggedIn();
  const get = http.get.getMockImplementation();
  http.get.mockImplementation(async (url, config) => {
    if (url === '/api/v1/transactions') {
      const { page, size, sort, ...filters } = config.params;
      const items = Object.keys(filters).length ? found : [LUNCH, RENT];
      const byAmount = sort === 'largest' || sort === 'smallest';
      return { data: { items, page: 0, size: 50, hasMore: false,
        dayTotals: byAmount ? [] : [{ date: TODAY, spending: '250.00', income: '0.00' }] } };
    }
    if (url === '/api/v1/transactions/count') return { data: { count } };
    if (url === '/api/v1/accounts') return { data: { accounts: [CASH], total: '0.00', cardDues: '0.00' } };
    return get(url, config);
  });
  await renderRouter('./app', { initialUrl: '/history' });
  await screen.findByText('Corner Café');
}

const lastList = () => http.get.mock.calls.filter(([url]) => url === '/api/v1/transactions').at(-1)[1].params;
const counts = () => http.get.mock.calls.filter(([url]) => url === '/api/v1/transactions/count');

describe('History search and filters', () => {
  it('searches after a pause in typing', async () => {
    await open({ found: [LUNCH] });
    await fireEvent.changeText(screen.getByLabelText('Search name, note or amount'), 'café');
    await waitFor(() => expect(lastList()).toMatchObject({ search: 'café' }), { timeout: 2000 });
  });

  it('shows the count and applies the filters only when asked', async () => {
    await open({ count: 3, found: [] });
    await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
    expect(await screen.findByRole('header', { name: 'Filters' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Transfers' }));

    await waitFor(() => expect(counts().at(-1)[1].params).toMatchObject({ type: 'transfer' }));
    expect(lastList().type).toBeUndefined();
    await fireEvent.press(await screen.findByRole('button', { name: 'Show 3 results' }));

    await waitFor(() => expect(lastList()).toMatchObject({ type: 'transfer' }));
    expect(await screen.findByRole('button', { name: 'Filters, 1' })).toBeTruthy();
  });

  it('says 1 result, and No results at zero', async () => {
    await open({ count: 1 });
    await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
    expect(await screen.findByRole('button', { name: 'Show 1 result' })).toBeTruthy();
    http.get.mockClear();
  });

  it('turns the button off when nothing matches', async () => {
    await open({ count: 0 });
    await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
    const button = await screen.findByRole('button', { name: 'No results' });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('Close leaves without applying', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Income' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));

    expect(await screen.findByRole('button', { name: 'Filters' })).toBeTruthy();
    expect(lastList().type).toBeUndefined();
  });

  it('Clear resets every filter', async () => {
    await open({ count: 2 });
    await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Income' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'This month' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Show 2 results' }));
    await screen.findByRole('button', { name: 'Filters, 2' });

    await fireEvent.press(screen.getByRole('button', { name: 'Filters, 2' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Clear' }));
    expect(screen.getByRole('radio', { name: 'All', checked: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'All dates', checked: true })).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: 'Show 2 results' }));
    await waitFor(() => expect(lastList()).toEqual({ page: 0, size: 50, sort: 'newest' }));
  });

  it('a search with no results says what it looked for', async () => {
    await open({ count: 0, found: [] });
    await fireEvent.changeText(screen.getByLabelText('Search name, note or amount'), 'birthday cake');
    expect(await screen.findByText('No matches', {}, { timeout: 2000 })).toBeTruthy();
    expect(screen.getByText('Nothing matches “birthday cake”.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeTruthy();
  });

  it('Search all dates drops only the dates', async () => {
    await open({ count: 1, found: [] });
    await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'This month' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Expenses' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Show 1 result' }));

    expect(await screen.findByText('No matches')).toBeTruthy();
    expect(screen.getByText('Nothing matches these filters.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Search all dates' }));

    await waitFor(() => expect(lastList().from).toBeUndefined());
    expect(lastList()).toMatchObject({ type: 'expense' });
  });

  it('largest first is one flat list with dates on the rows', async () => {
    await open({ count: 2, found: [RENT, LUNCH] });
    await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Sort by, Newest first' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Largest first' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Show 2 results' }));

    await waitFor(() => expect(lastList()).toMatchObject({ sort: 'largest' }));
    expect(await screen.findByText(/27 Nov 2026/)).toBeTruthy();
    expect(screen.queryByText('Today')).toBeNull();
  });

  it('stops filtering by categories of the other kind when Type changes', async () => {
    await open({ count: 2 });
    await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
    await fireEvent.press(await screen.findByRole('button', { name: /^Category/ }));
    await fireEvent.press(await screen.findByRole('checkbox', { name: /^Food/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Income' }));

    await waitFor(() => expect(counts().at(-1)[1].params).toMatchObject({ type: 'income' }));
    expect(counts().at(-1)[1].params.categoryId).toBeUndefined();
  });

  it('filters by the dates Choose dates shows', async () => {
    await open({ count: 2 });
    await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Choose dates' }));

    await waitFor(() => expect(counts().at(-1)[1].params).toMatchObject({ from: TODAY, to: TODAY }));
  });

  it('refuses a To date before From', async () => {
    await open({ count: 2 });
    await fireEvent.press(screen.getByRole('button', { name: 'Filters' }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Choose dates' }));
    await fireEvent.press(screen.getByRole('button', { name: /^To,/ }));
    const options = DateTimePickerAndroid.open.mock.calls.at(-1)[0];
    await act(async () => options.onChange({ type: 'set' }, new Date(2020, 0, 1)));

    expect(screen.getByText('Choose a date on or after From.')).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Show 2 results' })).toBeDisabled();
  });
});
