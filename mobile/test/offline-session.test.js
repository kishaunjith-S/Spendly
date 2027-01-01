// Offline viewing after a restart, logging out with entries waiting, and a second person on the phone.
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { cleanup } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';

import { session } from '../src/auth/session';
import { queue } from '../src/offline/queue';
import { CATEGORIES, EMPTY_PAGE, eventually, loggedIn, PROFILE } from './helpers';
import http from './mockHttp';

const CASH = { id: 'cash1', name: 'Cash', type: 'cash', currency: 'INR', openingBalance: '1000.00', openingDate: '2026-01-01',
  balance: '1000.00', archived: false, defaultCash: true, canArchive: false, version: 0 };
const LUNCH = { id: 's1', type: 'expense', amount: '250.00', categoryId: 'food', accountId: 'cash1',
  occurredAt: new Date().toISOString(), localDate: require('../src/money/dates').todayIn(), timeZone: 'Asia/Kolkata',
  merchant: 'Lunch at Annapoorna', description: null, paymentMethod: null, notes: null, version: 0 };
const TEA = { ...LUNCH, id: 't9', amount: '20.00', merchant: 'Tea' };
const nowhere = () => ({ isAxiosError: true, request: {}, response: undefined });
const kv = () => require('expo-sqlite/kv-store').__store();

function server({ profile = PROFILE } = {}) {
  const get = http.get.getMockImplementation();
  http.get.mockImplementation(async (url, config) => {
    if (url === '/api/v1/me') return { data: profile };
    if (url === '/api/v1/accounts') return { data: { accounts: [CASH], total: '1000.00', cardDues: '0.00' } };
    if (url === '/api/v1/categories') return { data: { categories: CATEGORIES } };
    if (url === '/api/v1/transactions') return { data: { ...EMPTY_PAGE, items: [LUNCH], dayTotals: [] } };
    return get(url, config);
  });
}

/** A queued create that was tried once and is waiting a while before the next try. */
async function waiting(userId = 'u1', body = TEA) {
  await queue.add(userId, { entryId: body.id, op: 'create', body });
  const [row] = (await queue.list(userId)).filter((r) => r.entryId === body.id);
  await queue.update(row.seq, { attempts: 1, nextAt: Date.now() + 60000 });
}

it('shows the last accounts and History when offline after a restart', async () => {
  await loggedIn();
  server();
  await renderRouter('./app', { initialUrl: '/history' });
  expect(await screen.findByText('Lunch at Annapoorna')).toBeTruthy();
  await eventually(() => expect([...kv().values()].join('')).toMatch(/Annapoorna/)); // kept on the phone
  await cleanup(); // the app closes

  // The app closes, and opens again in flight mode.
  session.__reset();
  http.get.mockImplementation(async () => { throw nowhere(); });
  http.post.mockImplementation(async () => { throw nowhere(); });
  require('@react-native-community/netinfo').__setConnected(false);
  await renderRouter('./app', { initialUrl: '/history' });

  expect(await screen.findByText('Lunch at Annapoorna')).toBeTruthy();
});

it('logging out with entries waiting warns first', async () => {
  await loggedIn();
  server();
  await waiting();
  await waiting('u1', { ...TEA, id: 't10' });
  await renderRouter('./app', { initialUrl: '/settings' });

  await fireEvent.press(await screen.findByRole('button', { name: 'Log out' }));

  expect(await screen.findByRole('header', { name: '2 expenses haven’t synced' })).toBeTruthy();
  expect(screen.getByText('If you log out now, they stay on this phone and sync the next time you log in here.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Sync now' })).toBeTruthy();
  expect(session.getState().status).toBe('signedIn');
});

it('Sync now sends what’s waiting, then logs out', async () => {
  await loggedIn();
  server();
  await waiting();
  const [row] = await queue.list('u1');
  await queue.update(row.seq, { nextAt: 0 }); // the connection is back
  const before = http.post.getMockImplementation();
  http.post.mockImplementation(async (url, body) => {
    if (url === '/api/v1/transactions') throw nowhere(); // not yet: the sheet stays with the count
    return before(url, body);
  });
  await renderRouter('./app', { initialUrl: '/settings' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Log out' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Sync now' }));
  expect(await screen.findByText('Still 1 expense to sync. Check your connection and try again.')).toBeTruthy();

  http.post.mockImplementation(async (url, body) => {
    if (url === '/api/v1/transactions') return { data: { ...body, version: 0, reopenedAccounts: [] } };
    return before(url, body);
  });
  await queue.update((await queue.list('u1'))[0].seq, { nextAt: 0 });
  await fireEvent.press(screen.getByRole('button', { name: 'Sync now' }));

  await eventually(() => expect(session.getState().status).toBe('signedOut'));
  expect(await queue.list('u1')).toEqual([]);
});

it('Log out anyway keeps the queue for next time', async () => {
  await loggedIn();
  server();
  await waiting();
  await renderRouter('./app', { initialUrl: '/settings' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Log out' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Log out anyway' }));

  await eventually(() => expect(session.getState().status).toBe('signedOut'));
  expect((await queue.list('u1')).map((r) => r.entryId)).toEqual(['t9']);
});

it('anotherUserNeverSeesTheQueue', async () => {
  await waiting('u1'); // Meera's, waiting on this phone
  await loggedIn({ ...PROFILE, id: 'u2', name: 'Arjun', email: 'arjun@example.test' });
  server({ profile: { ...PROFILE, id: 'u2', name: 'Arjun', email: 'arjun@example.test' } });
  const before = http.post.getMockImplementation();
  http.post.mockImplementation(async (url, body) => {
    if (url === '/api/v1/transactions') return { data: { ...body, version: 0, reopenedAccounts: [] } };
    return before(url, body);
  });
  await renderRouter('./app', { initialUrl: '/history' });

  expect(await screen.findByText('Lunch at Annapoorna')).toBeTruthy();
  expect(screen.queryByText('Tea')).toBeNull();
  expect(screen.queryByText('Waiting to sync')).toBeNull();
  await act(() => require('expo-router').router.navigate('/'));
  expect(await screen.findByText('₹1,000')).toBeTruthy();
  expect(http.post.mock.calls.filter(([url]) => url === '/api/v1/transactions')).toEqual([]);
  expect(await queue.list('u1')).toHaveLength(1);
});

it('logging out clears the cache but not the queue', async () => {
  await loggedIn();
  server();
  await waiting();
  await renderRouter('./app', { initialUrl: '/history' });
  expect(await screen.findByText('Lunch at Annapoorna')).toBeTruthy();
  await eventually(() => expect([...kv().values()].join('')).toMatch(/Annapoorna/));

  await act(() => require('expo-router').router.push('/settings'));
  await fireEvent.press(await screen.findByRole('button', { name: 'Log out' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Log out anyway' }));
  await eventually(() => expect(session.getState().status).toBe('signedOut'));

  await eventually(() => expect([...kv().values()].join('')).not.toMatch(/Annapoorna/));
  expect(await queue.list('u1')).toHaveLength(1);
  expect(await SecureStore.getItemAsync('spendly.userId')).toBeNull();
});
