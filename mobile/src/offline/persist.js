// What the phone keeps for viewing offline: accounts, categories, Home's months and the first page
// of the plain History list, saved with TanStack Query's persister in expo-sqlite's key-value store. The saved
// copy is stamped with the person's ID, so someone else logging in never sees it, and logging out
// removes it. It never holds the queue, which lives in its own table (queue.js).
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import Storage from 'expo-sqlite/kv-store';

export const CACHE_KEY = 'spendly.cache';
export const CACHE_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const PLAIN_HISTORY = JSON.stringify({ sort: 'newest' });

/** Only what offline viewing needs, and only once it has loaded. */
export function keepOffline(query) {
  if (query.state.status !== 'success') return false;
  const [kind, part, params] = query.queryKey;
  if (kind === 'accounts' || kind === 'categories' || kind === 'budgets') return true;
  if (kind !== 'transactions') return false;
  if (part === 'summary' || part === 'recent') return true; // Home's months
  return part === 'pages' && JSON.stringify(params) === PLAIN_HISTORY;
}

/** History keeps only its first page: the most recent entries. */
function firstPageOnly(client) {
  const queries = client.clientState.queries.map((q) => (q.state.data?.pages
    ? { ...q, state: { ...q.state, data: { pages: q.state.data.pages.slice(0, 1), pageParams: q.state.data.pageParams.slice(0, 1) } } }
    : q));
  return { ...client, clientState: { ...client.clientState, queries } };
}

// Each login gets its own persister, so a save still waiting from someone who logged out can be
// cancelled (removeClient drops it) and never writes their data back.
let active = null;

/** persistQueryClientRestore/Subscribe options for one person's login. */
export function persistOptions(userId) {
  active = createAsyncStoragePersister({
    storage: Storage,
    key: CACHE_KEY,
    serialize: (client) => JSON.stringify(firstPageOnly(client)),
  });
  return { persister: active, maxAge: CACHE_AGE_MS, buster: userId, dehydrateOptions: { shouldDehydrateQuery: keepOffline } };
}

/** On logout: nothing of this person's is left to show, and no save still waiting can bring it back. */
export async function clearCache() {
  const persister = active;
  active = null;
  await (persister ? persister.removeClient() : Storage.removeItem(CACHE_KEY));
}
