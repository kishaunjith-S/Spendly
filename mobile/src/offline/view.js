// What the queue means for the screens: each waiting entry as it will be once it's synced.
// Pure functions, so the screens and their tests share one answer.

/**
 * Applies each entry's rows in order. Returns Map<entryId, { entry, status, problem, serverVersion,
 * removed, created }>: entry is the transaction as it will be on the server; removed is true when a
 * delete is waiting; created is true when the server may not have it yet (its create is queued).
 * status is 'attention' if any row for it needs attention, else 'waiting'.
 */
export function pendingEntries(rows) {
  const entries = new Map();
  for (const row of rows ?? []) {
    const current = entries.get(row.entryId) ?? { entry: null, status: 'waiting', problem: null, serverVersion: null,
      removed: false, created: false };
    if (row.op === 'create') {
      current.entry = { ...row.body };
      current.created = true;
    } else if (row.op === 'update') {
      current.entry = { ...(current.entry ?? {}), ...row.body, id: row.entryId };
    } else {
      current.removed = true;
    }
    if (row.status === 'needs_attention') {
      current.status = 'attention';
      current.problem = row.problem;
      current.serverVersion = row.serverVersion;
    }
    entries.set(row.entryId, current);
  }
  return entries;
}

/** One entry's queued state, or null when nothing for it is waiting. */
export function entryFromQueue(rows, entryId) {
  return pendingEntries((rows ?? []).filter((r) => r.entryId === entryId)).get(entryId) ?? null;
}
