// Entries waiting to upload. Each row is one request (create, update or delete) for one entry,
// and belongs to one person: every read is filtered by their user ID, so someone else logging in
// on this phone never sees them. Logging out never deletes rows.
import { getDb } from './db';

const listeners = new Set();
const changed = () => listeners.forEach((listener) => listener());

// Work that reads rows and then writes them runs one piece at a time: the sender picking a row to
// send, and the phone changing or undoing one. Neither can act on what the other is about to change.
let chain = Promise.resolve();

const COLUMNS = { status: 'status', attempts: 'attempts', nextAt: 'next_at', problem: 'problem',
  serverVersion: 'server_version', body: 'body' };
const AS_JSON = new Set(['problem', 'body']);

function toRow(r) {
  return {
    seq: r.seq, entryId: r.entry_id, op: r.op, body: JSON.parse(r.body), status: r.status,
    attempts: r.attempts, nextAt: r.next_at, problem: r.problem ? JSON.parse(r.problem) : null,
    serverVersion: r.server_version, base: r.base ? JSON.parse(r.base) : null,
  };
}

export const queue = {
  /** This person's rows, oldest first. */
  async list(userId) {
    const db = await getDb();
    const rows = await db.getAllAsync('SELECT * FROM queue WHERE user_id = ? ORDER BY seq', [userId]);
    return rows.map(toRow);
  },

  /** base: for an update or delete, the entry as the server has it before this row, for totals. */
  async add(userId, { entryId, op, body, base = null }) {
    const db = await getDb();
    await db.runAsync('INSERT INTO queue (user_id, entry_id, op, body, base, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, entryId, op, JSON.stringify(body), base ? JSON.stringify(base) : null, Date.now()]);
    changed();
  },

  /** changes: any of status, attempts, nextAt, problem, serverVersion, body. */
  async update(seq, changes) {
    const keys = Object.keys(changes).filter((key) => COLUMNS[key]);
    if (!keys.length) return;
    const db = await getDb();
    const values = keys.map((key) => {
      const value = changes[key];
      return AS_JSON.has(key) && value != null ? JSON.stringify(value) : value ?? null;
    });
    await db.runAsync(`UPDATE queue SET ${keys.map((key) => `${COLUMNS[key]} = ?`).join(', ')} WHERE seq = ?`,
      [...values, seq]);
    changed();
  },

  async remove(seq) {
    const db = await getDb();
    await db.runAsync('DELETE FROM queue WHERE seq = ?', [seq]);
    changed();
  },

  /** Every row for one entry, such as when the server says it was already deleted. */
  async removeEntry(userId, entryId) {
    const db = await getDb();
    await db.runAsync('DELETE FROM queue WHERE user_id = ? AND entry_id = ?', [userId, entryId]);
    changed();
  },

  /** On app open: a row the app was sending when it closed gets sent again. */
  async resetSending(userId) {
    const db = await getDb();
    await db.runAsync("UPDATE queue SET status = 'waiting' WHERE user_id = ? AND status = 'sending'", [userId]);
    changed();
  },

  /** "Sync now": rows waiting to retry are sent at once instead. */
  async retryNow(userId) {
    const db = await getDb();
    await db.runAsync("UPDATE queue SET next_at = 0 WHERE user_id = ? AND status = 'waiting'", [userId]);
    changed();
  },

  /** Runs work after any already queued here, so a read and the writes based on it aren't interleaved. */
  exclusive(work) {
    const next = chain.then(work);
    chain = next.catch(() => {});
    return next;
  },

  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
