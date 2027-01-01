// The sender: queued rows go to the server one at a time, oldest first, each exactly once.
// Loaded for each test, because one test reloads every module to stand for an app restart.
let http;
let queue;
let sync;
beforeEach(() => {
  http = require('./mockHttp');
  ({ queue } = require('../src/offline/queue'));
  ({ sync } = require('../src/offline/sync'));
  sync.__reset();
});
afterEach(() => {
  sync.__reset();
  jest.useRealTimers();
});

const offline = () => ({ isAxiosError: true, code: 'ERR_NETWORK', request: {}, response: undefined });
const problem = (status, code, title = 'No', errors = []) =>
  ({ isAxiosError: true, response: { status, data: { code, title, errors }, headers: {} } });

const body = (id, extra = {}) => ({ id, type: 'expense', amount: '250.00', categoryId: 'food', accountId: 'cash',
  merchant: 'Corner Cafe', description: null, paymentMethod: null, notes: null,
  occurredAt: '2027-01-01T05:30:00.000Z', localDate: '2027-01-01', timeZone: 'Asia/Kolkata', ...extra });
const saved = (b, version = 0) => ({ ...b, version, reopenedAccounts: [] });

/** The server as a map of id -> saved record, answering like the real one. */
function fakeServer(records = new Map()) {
  http.post.mockImplementation(async (url, b) => {
    if (!records.has(b.id)) records.set(b.id, saved(b));
    return { data: records.get(b.id) };
  });
  http.put.mockImplementation(async (url, b) => {
    const id = url.split('/').pop();
    const current = records.get(id);
    if (!current) throw problem(404, 'not_found');
    if (current.version !== b.version) throw problem(409, 'version_conflict');
    const next = { ...current, ...b, id, version: current.version + 1 };
    records.set(id, next);
    return { data: next };
  });
  http.delete.mockImplementation(async (url) => {
    records.delete(url.split('/').pop());
    return { data: { reopenedAccounts: [] } };
  });
  http.get.mockImplementation(async (url) => {
    const record = records.get(url.split('/').pop());
    if (!record) throw problem(410, 'transaction_deleted');
    return { data: record };
  });
  return records;
}

test('sends rows oldest first, one at a time', async () => {
  const records = fakeServer();
  const order = [];
  http.post.mockImplementation(async (url, b) => {
    order.push(b.id);
    records.set(b.id, saved(b));
    return { data: records.get(b.id) };
  });
  await queue.add('u1', { entryId: 'a', op: 'create', body: body('a') });
  await queue.add('u1', { entryId: 'b', op: 'create', body: body('b') });
  await queue.add('u2', { entryId: 'c', op: 'create', body: body('c') });

  await sync.run('u1');

  expect(order).toEqual(['a', 'b']);
  expect(await queue.list('u1')).toEqual([]);
  expect(await queue.list('u2')).toHaveLength(1); // someone else's rows wait for their own login
});

test('sendsOnceAcrossARestart', async () => {
  const records = fakeServer();
  // The server saves it, but the reply never arrives.
  http.post.mockImplementationOnce(async (url, b) => {
    records.set(b.id, saved(b));
    throw offline();
  });
  await queue.add('u1', { entryId: 'a', op: 'create', body: body('a') });
  await sync.run('u1');
  expect((await queue.list('u1'))[0]).toMatchObject({ status: 'waiting', attempts: 1 });

  // The app closes and opens again.
  jest.resetModules();
  http = require('./mockHttp');
  ({ queue } = require('../src/offline/queue'));
  ({ sync } = require('../src/offline/sync'));
  const before = http.post.mock.calls.length; // a fresh mock after the restart
  fakeServer(records);
  await queue.resetSending('u1');
  await queue.update((await queue.list('u1'))[0].seq, { nextAt: 0 });
  await sync.run('u1');

  expect(before).toBe(0);
  expect(http.post).toHaveBeenCalledTimes(1); // once before the restart, once after
  expect(http.post.mock.calls[0][1].id).toBe('a');
  expect(records.size).toBe(1);
  expect(await queue.list('u1')).toEqual([]);
});

test('editAfterLostReplyUsesTheServerVersion', async () => {
  const records = fakeServer();
  records.set('a', saved(body('a'), 4)); // saved earlier; the reply that said version 4 was lost
  await queue.add('u1', { entryId: 'a', op: 'create', body: body('a') });
  await queue.add('u1', { entryId: 'a', op: 'update', body: { ...body('a', { amount: '300.00' }), version: 0 } });

  await sync.run('u1');

  expect(http.put).toHaveBeenCalledWith('/api/v1/transactions/a', expect.objectContaining({ version: 4, amount: '300.00' }));
  expect(records.get('a')).toMatchObject({ amount: '300.00', version: 5 });
  expect(await queue.list('u1')).toEqual([]);
});

test('retries with growing waits, capped at five minutes', async () => {
  expect([1, 2, 3, 9, 10, 30].map(sync.retryDelay)).toEqual([2000, 4000, 8000, 300000, 300000, 300000]);

  jest.useFakeTimers({ now: new Date('2027-01-01T06:00:00Z') });
  fakeServer();
  http.post.mockRejectedValueOnce(offline()).mockRejectedValueOnce(offline());
  await queue.add('u1', { entryId: 'a', op: 'create', body: body('a') });

  await sync.run('u1');
  expect((await queue.list('u1'))[0]).toMatchObject({ status: 'waiting', attempts: 1,
    nextAt: Date.now() + 2000 });
  await jest.advanceTimersByTimeAsync(2000);
  expect(http.post).toHaveBeenCalledTimes(2);
  expect((await queue.list('u1'))[0]).toMatchObject({ attempts: 2, nextAt: Date.now() + 4000 });
  await jest.advanceTimersByTimeAsync(4000);
  expect(http.post).toHaveBeenCalledTimes(3);
  expect(await queue.list('u1')).toEqual([]);
});

test('a 409 whose server copy matches is done', async () => {
  const records = fakeServer();
  // The edit was saved, but its reply was lost: the server is at version 1 with the new amount.
  records.set('a', saved(body('a', { amount: '300.00' }), 1));
  await queue.add('u1', { entryId: 'a', op: 'update', body: { ...body('a', { amount: '300.00' }), version: 0 } });
  await queue.add('u1', { entryId: 'a', op: 'update', body: { ...body('a', { amount: '310.00' }), version: 0 } });

  await sync.run('u1');

  expect(await queue.list('u1')).toEqual([]);
  expect(records.get('a')).toMatchObject({ amount: '310.00', version: 2 });
});

test('a 409 whose server copy differs needs attention', async () => {
  const records = fakeServer();
  records.set('a', saved(body('a', { amount: '999.00' }), 3)); // changed on another phone
  await queue.add('u1', { entryId: 'a', op: 'update', body: { ...body('a', { amount: '300.00' }), version: 0 } });

  await sync.run('u1');

  const [row] = await queue.list('u1');
  expect(row).toMatchObject({ status: 'needs_attention', serverVersion: 3 });
  expect(row.body.amount).toBe('300.00'); // the phone's edit is kept, never dropped
  expect(records.get('a').amount).toBe('999.00');
});

test('410 drops every row for that entry', async () => {
  fakeServer();
  http.put.mockRejectedValueOnce(problem(410, 'transaction_deleted'));
  await queue.add('u1', { entryId: 'a', op: 'update', body: { ...body('a'), version: 0 } });
  await queue.add('u1', { entryId: 'a', op: 'delete', body: { id: 'a' } });

  await sync.run('u1');

  expect(await queue.list('u1')).toEqual([]);
  expect(http.delete).not.toHaveBeenCalled();
});

test('a refusal needs attention and keeps the next entry moving', async () => {
  const records = fakeServer();
  http.post.mockRejectedValueOnce(problem(400, 'validation_failed', 'Check the details',
    [{ field: 'categoryId', message: 'Choose a category' }]));
  await queue.add('u1', { entryId: 'a', op: 'create', body: body('a') });
  await queue.add('u1', { entryId: 'a', op: 'delete', body: { id: 'a' } });
  await queue.add('u1', { entryId: 'b', op: 'create', body: body('b') });

  await sync.run('u1');

  const rows = await queue.list('u1');
  expect(rows.map((r) => [r.entryId, r.op, r.status])).toEqual([
    ['a', 'create', 'needs_attention'], ['a', 'delete', 'waiting']]); // a's delete waits behind its create
  expect(rows[0].problem).toEqual({ title: 'Check the details', detail: '', fieldErrors: { categoryId: 'Choose a category' } });
  expect(records.has('b')).toBe(true);
});

test('an expired session stops and keeps rows waiting', async () => {
  fakeServer();
  http.post.mockRejectedValueOnce(problem(401, 'unauthenticated'));
  await queue.add('u1', { entryId: 'a', op: 'create', body: body('a') });
  await queue.add('u1', { entryId: 'b', op: 'create', body: body('b') });

  await sync.run('u1');

  expect(sync.getState().needsLogin).toBe(true);
  expect((await queue.list('u1')).map((r) => r.status)).toEqual(['waiting', 'waiting']);
  expect(http.post).toHaveBeenCalledTimes(1);
});

test('tells the app after each row the server confirms', async () => {
  fakeServer();
  const sent = jest.fn();
  const stop = sync.onSent(sent);
  await queue.add('u1', { entryId: 'a', op: 'create', body: body('a') });
  await sync.run('u1');
  expect(sent).toHaveBeenCalledWith(expect.objectContaining({ entryId: 'a', op: 'create' }),
    expect.objectContaining({ id: 'a', version: 0 }));
  stop();
});

test('runs asked for together share one pass, and one asked mid-run goes round again', async () => {
  const records = fakeServer();
  await queue.add('u1', { entryId: 'a', op: 'create', body: body('a') });
  const first = sync.run('u1');
  const second = sync.run('u1');
  await queue.add('u1', { entryId: 'b', op: 'create', body: body('b') });
  await Promise.all([first, second]);
  expect(http.post.mock.calls.map(([, b]) => b.id)).toEqual(['a', 'b']);
  expect(records.size).toBe(2);
});

test('never logs amounts or merchants', async () => {
  const output = [];
  const spies = ['log', 'info', 'warn', 'error', 'debug'].map((name) =>
    jest.spyOn(console, name).mockImplementation((...args) => output.push(args.map(String).join(' '))));
  fakeServer();
  http.post.mockRejectedValueOnce(problem(400, 'validation_failed'));
  http.put.mockRejectedValueOnce(offline());
  await queue.add('u1', { entryId: 'a', op: 'create', body: body('a', { amount: '4321.00', merchant: 'Secret Shop' }) });
  await queue.add('u1', { entryId: 'b', op: 'update', body: { ...body('b', { notes: 'private note' }), version: 0 } });
  await sync.run('u1');
  spies.forEach((spy) => spy.mockRestore());
  expect(output.join('\n')).not.toMatch(/4321|Secret Shop|private note/);
});

test('a person’s rows are never sent after they log out', async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] });
  const records = fakeServer();
  const sent = [];
  let refuse;
  http.post.mockImplementation(async (url, b) => {
    sent.push(b.id);
    if (b.id === 'a') await new Promise((resolve, reject) => { refuse = () => reject(problem(400, 'validation_failed')); });
    records.set(b.id, saved(b));
    return { data: records.get(b.id) };
  });
  await queue.add('u1', { entryId: 'a', op: 'create', body: body('a') });
  await queue.add('u1', { entryId: 'b', op: 'create', body: body('b') });
  await queue.add('u2', { entryId: 'c', op: 'create', body: body('c') });

  const first = sync.run('u1');
  while (!refuse) await new Promise((resolve) => { setImmediate(resolve); });
  sync.stop(); // u1 logs out while 'a' is on its way
  const second = sync.run('u2'); // and u2 logs in
  refuse();
  await first;
  await second;
  await jest.advanceTimersByTimeAsync(10 * 60 * 1000);

  expect(sent).toEqual(['a', 'c']); // 'b' waits for u1 to log in again
  expect((await queue.list('u1')).map((r) => r.entryId)).toEqual(['a', 'b']);
});

test('a delete the server doesn’t have is done', async () => {
  fakeServer();
  http.delete.mockImplementation(async () => { throw problem(404, 'not_found'); });
  await queue.add('u1', { entryId: 'a', op: 'delete', body: { id: 'a' } });

  await sync.run('u1');

  expect(await queue.list('u1')).toEqual([]);
});

test('an undo tapped as the sender starts is never lost', async () => {
  const { offline } = require('../src/offline/useOffline');
  const records = fakeServer();
  await queue.add('u1', { entryId: 'a', op: 'create', body: body('a') });

  await Promise.all([sync.run('u1'), offline.undo('u1', 'a', body('a'))]);
  await sync.run('u1');

  expect(records.has('a')).toBe(false); // never sent, or sent and then deleted
  expect(await queue.list('u1')).toEqual([]);
});

test('an edit made while its row is being sent is sent too', async () => {
  const { offline } = require('../src/offline/useOffline');
  const records = fakeServer();
  await queue.add('u1', { entryId: 'a', op: 'create', body: body('a') });

  await Promise.all([sync.run('u1'), offline.change('u1', 'a', { amount: '300.00' })]);
  await sync.run('u1');

  expect(records.get('a').amount).toBe('300.00');
  expect(await queue.list('u1')).toEqual([]);
});
