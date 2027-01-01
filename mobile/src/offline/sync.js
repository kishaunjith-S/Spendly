// The sender: uploads one person's queued rows one at a time, oldest first. Rows for one entry go
// strictly in order, each taking the version the server gave the one before. Every reply ends as
// one of four outcomes: done, try again later, needs attention, or dropped.
//
// It never logs: a row holds amounts, merchants and notes (Phase 1, section 9).
import { toApiError } from '../api/errors';
import { transactionsApi } from '../api/transactions';
import { queue } from './queue';

const CAP_MS = 5 * 60 * 1000;

/** 2 s after the first failed attempt, then 4, 8 and so on, never more than 5 minutes. */
export function retryDelay(attempts) {
  return Math.min(2000 * 2 ** (Math.max(attempts, 1) - 1), CAP_MS);
}

// The fields a person can change. If the server's copy has all of the edit's values, the edit
// already arrived (its reply was lost), so a 409 on it is not a conflict.
const FIELDS = ['type', 'amount', 'categoryId', 'accountId', 'merchant', 'description', 'paymentMethod', 'notes',
  'localDate'];
const same = (a, b) => (a ?? null) === (b ?? null);
const sameTime = (a, b) => Date.parse(a) === Date.parse(b);
const alreadyHas = (server, edit) => FIELDS.every((f) => same(server[f], edit[f])) && sameTime(server.occurredAt, edit.occurredAt);

const tryLater = (e) => ['network', 'timeout'].includes(e.kind) || e.status === null || e.status >= 500;
const problemOf = (e) => ({ title: e.title, detail: e.detail ?? '', fieldErrors: e.fieldErrors ?? {} });

let state = { running: false, needsLogin: false };
const listeners = new Set();
const sentListeners = new Set();
let running = null;
let again = false;
let timer = null;

function setState(next) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function retryAt(userId, at) {
  clearTimeout(timer);
  timer = setTimeout(() => { timer = null; run(userId); }, Math.max(at - Date.now(), 0));
}

/** The next row to send: the oldest one, skipping entries held back by a row that needs attention. */
function nextRow(rows) {
  const held = new Set();
  for (const row of rows) {
    if (held.has(row.entryId)) continue;
    if (row.status === 'needs_attention') { held.add(row.entryId); continue; }
    return row;
  }
  return null;
}

/** The entry's next row gets the version the server just returned, if it's an edit. */
async function passVersion(userId, entryId, version) {
  if (version == null) return;
  const next = (await queue.list(userId)).find((r) => r.entryId === entryId);
  if (next?.op === 'update') await queue.update(next.seq, { body: { ...next.body, version } });
}

async function confirmed(userId, row, reply) {
  await queue.remove(row.seq);
  await passVersion(userId, row.entryId, reply?.version);
  sentListeners.forEach((listener) => listener(row, reply));
}

function send(row) {
  if (row.op === 'create') return transactionsApi.create(row.body);
  if (row.op === 'update') return transactionsApi.update(row.entryId, row.body);
  return transactionsApi.remove(row.entryId);
}

/** A queued edit got 409: was it already saved, or did the entry change somewhere else? */
async function settleConflict(userId, row) {
  let server;
  try {
    server = await transactionsApi.get(row.entryId);
  } catch (error) {
    return failed(userId, row, toApiError(error));
  }
  if (alreadyHas(server, row.body)) return confirmed(userId, row, server);
  await queue.update(row.seq, { status: 'needs_attention', serverVersion: server.version,
    problem: { title: 'This changed somewhere else.', detail: '', fieldErrors: {} } });
  return 'next';
}

/**
 * What a failed send means. Returns 'stop' when nothing more should be sent for now.
 * row.attempts is the count before this attempt.
 */
async function failed(userId, row, e) {
  if (tryLater(e)) {
    const nextAt = Date.now() + retryDelay(row.attempts + 1);
    await queue.update(row.seq, { status: 'waiting', nextAt });
    retryAt(userId, nextAt);
    return 'stop';
  }
  if (e.status === 401) {
    await queue.update(row.seq, { status: 'waiting' });
    setState({ needsLogin: true });
    return 'stop';
  }
  if (e.status === 410) {
    await queue.removeEntry(userId, row.entryId); // the person deleted it: never recreate it
    return 'next';
  }
  await queue.update(row.seq, { status: 'needs_attention', problem: problemOf(e) });
  return 'next';
}

async function pass(userId) {
  for (;;) {
    const row = nextRow(await queue.list(userId));
    if (!row) return;
    if (row.nextAt > Date.now()) return retryAt(userId, row.nextAt);
    await queue.update(row.seq, { status: 'sending', attempts: row.attempts + 1 });
    let outcome = 'next';
    try {
      await confirmed(userId, row, await send(row));
    } catch (error) {
      const e = toApiError(error);
      outcome = e.status === 409 && row.op === 'update'
        ? await settleConflict(userId, row)
        : await failed(userId, row, e);
    }
    if (outcome === 'stop') return;
  }
}

async function drain(userId) {
  setState({ running: true, needsLogin: false });
  try {
    do {
      again = false;
      await pass(userId);
    } while (again);
  } finally {
    setState({ running: false });
  }
}

/** Sends what's waiting. Calls made together share one run; a call mid-run makes it go round again. */
function run(userId) {
  if (!userId) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = drain(userId).finally(() => { running = null; });
  return running;
}

export const sync = {
  run,
  retryDelay,
  getState: () => state,
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** Called with (row, reply) after each row the server confirms. */
  onSent(listener) {
    sentListeners.add(listener);
    return () => sentListeners.delete(listener);
  },
  /** On logout: stop waiting to retry for the person who left. */
  stop() {
    clearTimeout(timer);
    timer = null;
  },
  /** Tests only: resolves once nothing is being sent, or after a second if a request never answers. */
  async __idle() {
    const giveUp = Date.now() + 1000;
    while (running && Date.now() < giveUp) {
      await Promise.race([running.catch(() => {}), new Promise((resolve) => { setTimeout(resolve, 50); })]);
    }
  },
  /** Tests only. */
  __reset() {
    clearTimeout(timer);
    timer = null;
    running = null;
    again = false;
    state = { running: false, needsLogin: false };
    sentListeners.clear();
  },
};
