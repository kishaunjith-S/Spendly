// Saving, changing and undoing income and expenses through the queue, so they work offline,
// plus the hooks that keep the queue on screen and moving.
import NetInfo from '@react-native-community/netinfo';
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { useAccount, useAccounts } from '../api/accounts';
import { afterMoneyChange } from '../api/transactions';
import { useSession } from '../auth/useSession';
import { queue } from './queue';
import { sync } from './sync';
import { entryFromQueue, pendingEntries, withPendingBalances } from './view';

const entryRows = async (userId, entryId) => (await queue.list(userId)).filter((r) => r.entryId === entryId);

// A row can still be changed in place if the server can't have it: never tried, or refused.
const changeable = (row) => row.op !== 'delete' && row.status !== 'sending'
  && (row.status === 'needs_attention' || row.attempts === 0);

// Queue changes run one after another, and never between the sender choosing a row and marking it
// as being sent: two quick taps can't both read the queue before either writes, and an edit can't
// change a row the sender is already sending.
const oneAtATime = (work) => (...args) => queue.exclusive(() => work(...args));

// Entries taken back before the server could have them. A second Undo for one of these (a double tap)
// has nothing to do; without this it would look like an entry already uploaded.
const takenBack = new Set();

export const offline = {
  /** A new income or expense: queued, then sent if there's a connection. */
  save: oneAtATime(async (userId, body) => {
    await queue.add(userId, { entryId: body.id, op: 'create', body });
    sync.run(userId);
  }),

  /**
   * A change to an entry that still has queued rows. If its last row can't have reached the server,
   * that row is changed; otherwise an update goes after it (the sender gives it the right version).
   */
  change: oneAtATime(async (userId, entryId, fields) => {
    const rows = await entryRows(userId, entryId);
    const last = rows[rows.length - 1];
    if (!last) return false;
    const version = last.serverVersion ?? last.body.version ?? 0;
    if (changeable(last)) {
      const body = { ...last.body, ...fields, ...(last.op === 'update' || last.serverVersion != null ? { version } : {}) };
      await queue.update(last.seq, { body, status: 'waiting', problem: null, nextAt: 0 });
    } else {
      // Once the rows before it are confirmed, the server has the entry as those rows leave it.
      const base = entryFromQueue(rows, entryId)?.entry ?? null;
      const { id, version: ignored, reopenedAccounts, ...was } = last.body; // eslint-disable-line no-unused-vars
      await queue.add(userId, { entryId, op: 'update', body: { ...was, ...fields, version }, base });
    }
    sync.run(userId);
    return true;
  }),

  /**
   * Takes back an entry this phone saved. If the server can't have it, its rows are simply removed;
   * otherwise one delete is queued (after any rows still waiting), and kept until it's confirmed.
   */
  undo: oneAtATime(async (userId, entryId, saved = null) => {
    const rows = await entryRows(userId, entryId);
    const create = rows.find((r) => r.op === 'create');
    if (create && changeable(create)) {
      await queue.removeEntry(userId, entryId);
      takenBack.add(entryId);
      return;
    }
    if (rows.some((r) => r.op === 'delete') || (!rows.length && takenBack.has(entryId))) return;
    // Edits the server can't have (never tried, or refused) go: the delete replaces them, and a
    // refused one would otherwise hold the delete back for ever.
    const unsent = rows.filter(changeable);
    const kept = rows.filter((r) => !changeable(r));
    for (const row of unsent) await queue.remove(row.seq);
    // The entry as the server has it before the delete. saved: as this phone saved it, when no rows
    // are left to say (already uploaded).
    const base = kept.length ? entryFromQueue(kept, entryId)?.entry ?? null : unsent[0]?.base ?? saved;
    await queue.add(userId, { entryId, op: 'delete', body: { id: entryId }, base });
    sync.run(userId);
  }),

  /** Sends what's waiting now, without waiting out any retry delay: the connection is back. */
  async sendNow(userId) {
    await queue.retryNow(userId);
    return sync.run(userId);
  },
};

/** The logged-in person's queued rows, kept up to date; null until first read. */
export function useQueue() {
  const { userId } = useSession();
  const [rows, setRows] = useState(null);
  useEffect(() => {
    if (!userId) return setRows([]);
    let current = true;
    const read = () => queue.list(userId).then((next) => { if (current) setRows(next); });
    read();
    const stop = queue.subscribe(read);
    return () => { current = false; stop(); };
  }, [userId]);
  return rows;
}

/** The logged-in person's waiting entries (see view.js pendingEntries). */
export function usePending() {
  const rows = useQueue();
  return useMemo(() => pendingEntries(rows ?? []), [rows]);
}

/** useAccounts, with waiting entries already added to balances, the total and card dues. */
export function useAccountsWithPending(options) {
  const accounts = useAccounts(options);
  const pending = usePending();
  const data = useMemo(() => withPendingBalances(accounts.data, pending), [accounts.data, pending]);
  return { ...accounts, data };
}

/** useAccount for one account, with waiting entries added to its balance. */
export function useAccountWithPending(id) {
  const account = useAccount(id);
  const pending = usePending();
  const data = useMemo(() => {
    if (!account.data) return account.data;
    const one = account.data.account ?? account.data;
    const list = withPendingBalances({ accounts: [one], total: one.balance, cardDues: '0.00' }, pending);
    const balance = list.accounts[0].balance;
    return account.data.account ? { ...account.data, account: { ...one, balance } } : { ...one, balance };
  }, [account.data, pending]);
  return { ...account, data };
}

/** Whether the phone has a connection, as NetInfo last said. */
export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => NetInfo.addEventListener((state) => setOnline(isOnline(state))), []);
  return online;
}

const isOnline = (state) => Boolean(state.isConnected) && state.isInternetReachable !== false;

/**
 * Keeps the queue moving while someone is logged in: on app open, when the connection returns, and
 * when the app comes back to the front. After each upload, balances and History reload.
 */
export function useSyncTriggers() {
  const { status, userId } = useSession();
  const queryClient = useQueryClient();
  const active = status === 'signedIn' ? userId : null;

  useEffect(() => {
    if (!active) return undefined;
    let online = true;
    queue.resetSending(active).then(() => offline.sendNow(active));
    const stopNet = NetInfo.addEventListener((state) => {
      const now = isOnline(state);
      onlineManager.setOnline(now);
      if (now && !online) offline.sendNow(active);
      online = now;
    });
    const stopApp = AppState.addEventListener('change', (next) => { if (next === 'active') offline.sendNow(active); });
    const stopSent = sync.onSent(() => { afterMoneyChange(queryClient); });
    return () => {
      stopNet();
      stopApp.remove();
      stopSent();
      sync.stop();
    };
  }, [active, queryClient]);
}
