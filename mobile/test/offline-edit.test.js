// Changing or deleting an entry that is still waiting to upload: it works offline, through the queue.
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { queue } from '../src/offline/queue';
import { offline } from '../src/offline/useOffline';
import { CATEGORIES, eventually, loggedIn } from './helpers';
import http from './mockHttp';

const CASH = { id: 'cash1', name: 'Cash', type: 'cash', currency: 'INR', openingBalance: '0.00', openingDate: '2026-01-01',
  balance: '0.00', archived: false, defaultCash: true, canArchive: false, version: 0 };
const TEA = { id: 't9', type: 'expense', amount: '20.00', categoryId: 'food', accountId: 'cash1',
  occurredAt: '2027-01-01T05:30:00.000Z', localDate: '2027-01-01', timeZone: 'Asia/Kolkata', merchant: 'Tea stall',
  description: null, paymentMethod: null, notes: null };
const nowhere = () => ({ isAxiosError: true, request: {}, response: undefined });

const rows = async () => (await queue.list('u1')).map((r) => [r.op, r.attempts, r.body.amount ?? null]);

async function open({ attempts = 0 } = {}) {
  await loggedIn();
  const get = http.get.getMockImplementation();
  http.get.mockImplementation(async (url, config) => {
    if (url.startsWith('/api/v1/transactions/')) throw nowhere();
    if (url === '/api/v1/accounts') return { data: { accounts: [CASH], total: '0.00', cardDues: '0.00' } };
    if (url === '/api/v1/categories') return { data: { categories: CATEGORIES } };
    return get(url, config);
  });
  const before = http.post.getMockImplementation();
  http.post.mockImplementation(async (url, body) => {
    if (url === '/api/v1/transactions') throw nowhere();
    return before(url, body);
  });
  http.put.mockImplementation(async () => { throw nowhere(); });
  http.delete.mockImplementation(async () => { throw nowhere(); });
  await queue.add('u1', { entryId: 't9', op: 'create', body: TEA });
  const [row] = await queue.list('u1');
  // Already tried once, and waiting a while before the next try (opening the app tries it again).
  await queue.update(row.seq, { attempts, nextAt: attempts ? Date.now() + 60000 : 0 });
  await renderRouter('./app', { initialUrl: '/transaction/t9' });
  await screen.findByRole('header', { name: 'Edit expense' });
}

it('edits a waiting expense offline by changing its create', async () => {
  // Not tried yet: the sender is waiting on an older entry.
  await queue.add('u1', { entryId: 'older', op: 'create', body: { ...TEA, id: 'older' } });
  const [older] = await queue.list('u1');
  await queue.update(older.seq, { attempts: 1, nextAt: Date.now() + 60000 });
  await open();
  expect(screen.getByLabelText('Amount').props.value).toBe('20');

  await fireEvent.changeText(screen.getByLabelText('Amount'), '25');
  await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByText('Saved')).toBeTruthy();
  await eventually(async () => expect(await rows()).toEqual([['create', 1, '20.00'], ['create', 0, '25.00']]));
});

it('edits an attempted expense with an update after it', async () => {
  await open({ attempts: 1 });
  await fireEvent.changeText(screen.getByLabelText('Amount'), '25');
  await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByText('Saved')).toBeTruthy();
  await eventually(async () => expect(await rows()).toEqual([['create', expect.any(Number), '20.00'], ['update', 0, '25.00']]));
  expect((await queue.list('u1'))[1].body).toMatchObject({ merchant: 'Tea stall', version: 0 });
});

it('deletes an attempted expense by queueing a delete', async () => {
  await open({ attempts: 1 });
  await fireEvent.press(screen.getByRole('button', { name: 'Delete expense' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Delete' }));

  expect(await screen.findByText('Deleted')).toBeTruthy();
  await eventually(async () => expect(await rows()).toEqual([['create', expect.any(Number), '20.00'], ['delete', 0, null]]));
});

it('a saved entry with nothing queued still needs a connection', async () => {
  await loggedIn();
  const get = http.get.getMockImplementation();
  const LUNCH = { ...TEA, id: 't1', amount: '250.00', version: 2, reopenedAccounts: [] };
  http.get.mockImplementation(async (url, config) => {
    if (url === '/api/v1/transactions/t1') return { data: LUNCH };
    if (url === '/api/v1/accounts') return { data: { accounts: [CASH], total: '0.00', cardDues: '0.00' } };
    return get(url, config);
  });
  http.put.mockImplementation(async () => { throw nowhere(); });
  await renderRouter('./app', { initialUrl: '/transaction/t1' });
  await screen.findByRole('header', { name: 'Edit expense' });

  await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByText('You’re offline. Changes to saved entries need a connection.')).toBeTruthy();
  expect(await queue.list('u1')).toEqual([]);
});

it('two undos at once queue one delete', async () => {
  http.delete.mockImplementation(async () => { throw nowhere(); });
  await queue.add('u1', { entryId: 't9', op: 'create', body: TEA });
  const [row] = await queue.list('u1');
  await queue.update(row.seq, { attempts: 1, nextAt: Date.now() + 60000 });

  await Promise.all([offline.undo('u1', 't9'), offline.undo('u1', 't9')]);

  expect(await rows()).toEqual([['create', 1, '20.00'], ['delete', 0, null]]);
});

it('undo twice on an entry never tried leaves nothing queued', async () => {
  await queue.add('u1', { entryId: 't9', op: 'create', body: TEA });

  await Promise.all([offline.undo('u1', 't9', TEA), offline.undo('u1', 't9', TEA)]);

  expect(await rows()).toEqual([]);
});

it('deleting an entry whose edit was refused replaces the edit', async () => {
  http.delete.mockImplementation(async () => { throw nowhere(); });
  await queue.add('u1', { entryId: 't9', op: 'update', body: { ...TEA, version: 0 }, base: TEA });
  const [row] = await queue.list('u1');
  await queue.update(row.seq, { attempts: 1, status: 'needs_attention', problem: { title: 'No', detail: '', fieldErrors: {} } });

  await offline.undo('u1', 't9');

  expect(await rows()).toEqual([['delete', 0, null]]);
});
