// The phone's own database: for now, only the queue of entries waiting to upload.
import * as SQLite from 'expo-sqlite';

const NAME = 'spendly.db';

// Each step runs once, in order, and PRAGMA user_version remembers how far this phone got.
const STEPS = [
  `CREATE TABLE IF NOT EXISTS queue (
     seq INTEGER PRIMARY KEY AUTOINCREMENT,
     user_id TEXT NOT NULL,
     entry_id TEXT NOT NULL,
     op TEXT NOT NULL CHECK (op IN ('create', 'update', 'delete')),
     body TEXT NOT NULL,
     status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'sending', 'needs_attention')),
     attempts INTEGER NOT NULL DEFAULT 0,
     next_at INTEGER NOT NULL DEFAULT 0,
     problem TEXT,
     server_version INTEGER,
     base TEXT,
     created_at INTEGER NOT NULL
   );
   CREATE INDEX IF NOT EXISTS queue_by_user ON queue (user_id, seq);`,
];

async function migrate(db) {
  const { user_version: done } = await db.getFirstAsync('PRAGMA user_version');
  for (let step = done; step < STEPS.length; step += 1) {
    await db.execAsync(STEPS[step]);
    await db.execAsync(`PRAGMA user_version = ${step + 1}`);
  }
}

let opening = null;

/** The database, opened and brought up to date once per app run. */
export function getDb() {
  if (!opening) {
    opening = SQLite.openDatabaseAsync(NAME).then(async (db) => {
      await migrate(db);
      return db;
    });
    opening.catch(() => { opening = null; }); // a failed open is tried again next time
  }
  return opening;
}

/** Tests only: open afresh next time. */
export function __resetDb() {
  opening = null;
}
