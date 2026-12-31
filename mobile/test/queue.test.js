// The queue on the phone: rows kept in SQLite (here, Node's own SQLite through test/fakeSqlite.js).
// Loaded for each test, because one test reloads every module to stand for an app restart.
let queue;
beforeEach(() => {
  queue = require('../src/offline/queue').queue;
});

const create = (entryId, amount = '20.00') => ({ entryId, op: 'create', body: { id: entryId, amount } });

test('keeps rows in order for each user', async () => {
  await queue.add('u1', create('a'));
  await queue.add('u2', create('b'));
  await queue.add('u1', { entryId: 'a', op: 'delete', body: { id: 'a' } });

  const mine = await queue.list('u1');
  expect(mine.map((r) => [r.entryId, r.op, r.status, r.attempts])).toEqual([
    ['a', 'create', 'waiting', 0], ['a', 'delete', 'waiting', 0]]);
  expect(mine[0].body).toEqual({ id: 'a', amount: '20.00' });
  expect(mine[0].seq).toBeLessThan(mine[1].seq);
  expect((await queue.list('u2')).map((r) => r.entryId)).toEqual(['b']);
});

test('survives reopening the database', async () => {
  await queue.add('u1', create('a'));
  jest.resetModules();
  const reopened = require('../src/offline/queue').queue;
  expect((await reopened.list('u1')).map((r) => r.entryId)).toEqual(['a']);
});

test('changes, removes and forgets rows', async () => {
  await queue.add('u1', create('a'));
  await queue.add('u1', create('b'));
  const [first] = await queue.list('u1');
  await queue.update(first.seq, { status: 'needs_attention', attempts: 2, nextAt: 99, problem: { title: 'No' },
    serverVersion: 3, body: { id: 'a', amount: '30.00' } });
  expect((await queue.list('u1'))[0]).toMatchObject({ status: 'needs_attention', attempts: 2, nextAt: 99,
    problem: { title: 'No' }, serverVersion: 3, body: { id: 'a', amount: '30.00' } });

  await queue.remove(first.seq);
  expect((await queue.list('u1')).map((r) => r.entryId)).toEqual(['b']);
  await queue.removeEntry('u1', 'b');
  expect(await queue.list('u1')).toEqual([]);
});

test('puts rows left sending back to waiting', async () => {
  await queue.add('u1', create('a'));
  await queue.add('u2', create('b'));
  for (const user of ['u1', 'u2']) {
    const [row] = await queue.list(user);
    await queue.update(row.seq, { status: 'sending' });
  }
  await queue.resetSending('u1');
  expect((await queue.list('u1'))[0].status).toBe('waiting');
  expect((await queue.list('u2'))[0].status).toBe('sending');
});

test('tells listeners after every write', async () => {
  const listener = jest.fn();
  const stop = queue.subscribe(listener);
  await queue.add('u1', create('a'));
  const [row] = await queue.list('u1');
  await queue.update(row.seq, { attempts: 1 });
  await queue.remove(row.seq);
  expect(listener).toHaveBeenCalledTimes(3);
  stop();
  await queue.add('u1', create('b'));
  expect(listener).toHaveBeenCalledTimes(3);
});
