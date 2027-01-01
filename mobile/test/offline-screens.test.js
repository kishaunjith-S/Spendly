// Waiting entries on screen: History's rows and banners, the fix sheet, and Home's total.
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { queue } from '../src/offline/queue';
import { CATEGORIES, EMPTY_PAGE, eventually, loggedIn } from './helpers';
import http from './mockHttp';

const CASH = { id: 'cash1', name: 'Cash', type: 'cash', currency: 'INR', openingBalance: '1000.00', openingDate: '2026-01-01',
  balance: '1000.00', archived: false, defaultCash: true, canArchive: false, version: 0 };
const TEA = { id: 't9', type: 'expense', amount: '20.00', categoryId: 'food', accountId: 'cash1',
  occurredAt: new Date().toISOString(), localDate: require('../src/money/dates').todayIn(), timeZone: 'Asia/Kolkata',
  merchant: 'Tea', description: null, paymentMethod: null, notes: null };
const nowhere = () => ({ isAxiosError: true, request: {}, response: undefined });

/** A queued create that was tried once and is waiting a while before the next try. */
async function waiting(body = TEA, extra = {}) {
  await queue.add('u1', { entryId: body.id, op: 'create', body });
  const [row] = (await queue.list('u1')).filter((r) => r.entryId === body.id);
  await queue.update(row.seq, { attempts: 1, nextAt: Date.now() + 60000, ...extra });
}

async function open(url, { offline = false } = {}) {
  await loggedIn();
  if (offline) require('@react-native-community/netinfo').__setConnected(false);
  const get = http.get.getMockImplementation();
  http.get.mockImplementation(async (path, config) => {
    if (path === '/api/v1/accounts') return { data: { accounts: [CASH], total: '1000.00', cardDues: '0.00' } };
    if (path === '/api/v1/categories') return { data: { categories: CATEGORIES } };
    if (path === '/api/v1/transactions') return { data: EMPTY_PAGE };
    return get(path, config);
  });
  await renderRouter('./app', { initialUrl: url });
}

it('History shows waiting rows and the offline banner', async () => {
  await waiting();
  await open('/history', { offline: true });

  expect(await screen.findByText('You’re offline. 1 expense is waiting to sync, and it’s already in your totals.')).toBeTruthy();
  expect(screen.getByText('Tea')).toBeTruthy();
  expect(screen.getByText('Waiting to sync')).toBeTruthy();
});

it('a refused row opens Fix this expense, and Save sends it again', async () => {
  await waiting(TEA, { status: 'needs_attention',
    problem: { title: 'Check the details', detail: '', fieldErrors: { categoryId: 'This category no longer exists.' } } });
  await open('/history');
  http.post.mockImplementation(async (url, body) => {
    if (url === '/api/v1/transactions') return { data: { ...body, version: 0, reopenedAccounts: [] } };
    throw nowhere();
  });

  expect(await screen.findByText('1 expense needs attention.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /Needs attention\. Tap to fix/ }));
  expect(await screen.findByRole('header', { name: 'Fix this expense' })).toBeTruthy();
  expect(screen.getByText('This category no longer exists.')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Amount'), '25');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

  await eventually(async () => expect(await queue.list('u1')).toEqual([]));
  const sent = http.post.mock.calls.filter(([url]) => url === '/api/v1/transactions');
  expect(sent.at(-1)[1]).toMatchObject({ id: 't9', amount: '25.00' });
});

it('the fix sheet can delete a refused entry', async () => {
  await waiting(TEA, { status: 'needs_attention', problem: { title: 'Check the details', detail: '', fieldErrors: {} } });
  await open('/history');
  await fireEvent.press(await screen.findByRole('button', { name: /Needs attention\. Tap to fix/ }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Delete' }));

  await eventually(async () => expect(await queue.list('u1')).toEqual([]));
  expect(http.delete).not.toHaveBeenCalled(); // refused, so the server never had it
});

it('Home’s total includes what’s waiting', async () => {
  await waiting({ ...TEA, amount: '250.00' });
  await open('/');
  expect(await screen.findByText('₹750')).toBeTruthy();
});

it('coming back online sends at once, without waiting out the retry delay', async () => {
  await waiting();
  await open('/history', { offline: true });
  await screen.findByText('Waiting to sync');
  http.post.mockImplementation(async (url, body) => ({ data: { ...body, version: 0, reopenedAccounts: [] } }));

  require('@react-native-community/netinfo').__setConnected(true);

  await eventually(async () => expect(await queue.list('u1')).toEqual([]));
});

it('the fix sheet opens Edit for the other details', async () => {
  await waiting(TEA, { status: 'needs_attention',
    problem: { title: 'Check the details', detail: '', fieldErrors: { notes: 'Keep notes under 500 characters.' } } });
  await open('/history');
  await fireEvent.press(await screen.findByRole('button', { name: /Needs attention\. Tap to fix/ }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Edit all details' }));

  expect(await screen.findByRole('header', { name: 'Edit expense' })).toBeTruthy();
});
