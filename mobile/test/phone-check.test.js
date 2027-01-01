// Phase 6's "done when", run through the app's real screens: in flight mode, add three expenses,
// edit one and undo another, close the app completely, open it again, turn flight mode off, and the
// server ends up with exactly two expenses, each saved once.
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { cleanup } from '@testing-library/react-native';

import { session } from '../src/auth/session';
import { queue } from '../src/offline/queue';
import { CATEGORIES, EMPTY_PAGE, eventually, loggedIn } from './helpers';
import http from './mockHttp';

const CASH = { id: 'cash1', name: 'Cash', type: 'cash', currency: 'INR', openingBalance: '0.00', openingDate: '2026-01-01',
  balance: '0.00', archived: false, defaultCash: true, canArchive: false, version: 0 };
const nowhere = () => ({ isAxiosError: true, request: {}, response: undefined });
const netInfo = () => require('@react-native-community/netinfo');

/** The server: saved expenses by ID, and every create it was sent. Nothing answers in flight mode. */
function fakeServer() {
  const records = new Map();
  const creates = [];
  let flight = false;
  const get = http.get.getMockImplementation();
  const post = http.post.getMockImplementation();
  const reach = () => { if (flight) throw nowhere(); };
  http.get.mockImplementation(async (url, config) => {
    reach();
    if (url === '/api/v1/accounts') return { data: { accounts: [CASH], total: '0.00', cardDues: '0.00' } };
    if (url === '/api/v1/categories') return { data: { categories: CATEGORIES } };
    if (url === '/api/v1/transactions') return { data: EMPTY_PAGE };
    return get(url, config);
  });
  http.post.mockImplementation(async (url, body) => {
    reach();
    if (url !== '/api/v1/transactions') return post(url, body);
    creates.push(body.id);
    if (!records.has(body.id)) records.set(body.id, { ...body, version: 0 });
    return { data: { ...records.get(body.id), reopenedAccounts: [] } };
  });
  http.put.mockImplementation(async (url, body) => {
    reach();
    const id = url.split('/').pop();
    const next = { ...records.get(id), ...body, id, version: records.get(id).version + 1 };
    records.set(id, next);
    return { data: { ...next, reopenedAccounts: [] } };
  });
  http.delete.mockImplementation(async (url) => {
    reach();
    records.delete(url.split('/').pop());
    return { data: { reopenedAccounts: [] } };
  });
  return {
    records,
    creates,
    flightMode(on) {
      flight = on;
      netInfo().__setConnected(!on);
    },
  };
}

async function addExpense(amount) {
  await fireEvent.changeText(screen.getByLabelText('Amount'), amount);
  await fireEvent.press(screen.getByRole('button', { name: 'Food' }));
  await eventually(async () => expect((await queue.list('u1')).map((r) => r.body.amount)).toContain(`${amount}.00`));
}

it('flight mode: three added, one edited, one undone, restart, back online: exactly two on the server', async () => {
  await loggedIn();
  const server = fakeServer();
  await renderRouter('./app', { initialUrl: '/add' });
  await screen.findByRole('button', { name: 'Food' });

  server.flightMode(true);
  await addExpense('100');
  await addExpense('200');
  await addExpense('300');
  await fireEvent.press(screen.getByRole('button', { name: 'Undo' })); // takes back the 300
  await eventually(async () => expect(await queue.list('u1')).toHaveLength(2));

  // Edit the 100 to 150.
  const first = (await queue.list('u1')).find((r) => r.body.amount === '100.00');
  await act(() => require('expo-router').router.push(`/transaction/${first.entryId}`));
  await screen.findByRole('header', { name: 'Edit expense' });
  await fireEvent.changeText(screen.getByLabelText('Amount'), '150');
  await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
  expect(await screen.findByText('Saved')).toBeTruthy();
  expect(server.records.size).toBe(0); // nothing reached the server yet

  // Close the app completely, and open it again, still in flight mode.
  await cleanup();
  session.__reset();
  await renderRouter('./app', { initialUrl: '/add' });
  await screen.findByRole('button', { name: 'Food' });

  server.flightMode(false);

  await eventually(async () => expect(await queue.list('u1')).toEqual([]), { timeout: 10000 });
  const amounts = [...server.records.values()].map((r) => r.amount).sort();
  expect(amounts).toEqual(['150.00', '200.00']);
  expect(new Set(server.creates).size).toBe(2); // only two expenses were ever sent
});
