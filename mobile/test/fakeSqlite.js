// expo-sqlite in tests: the same async methods the app uses, run by Node's built-in SQLite, so
// the queue's real SQL is what the tests check. Databases live on globalThis, so they survive
// jest.resetModules the way a file on the phone survives the app restarting.
const { DatabaseSync } = require('node:sqlite');

const KEY = '__spendlyFakeSqlite';
const databases = () => {
  globalThis[KEY] ??= new Map();
  return globalThis[KEY];
};

const flat = (params) => (params.length === 1 && Array.isArray(params[0]) ? params[0] : params);

// A handle finds its database by name on every call, so a handle opened before __reset (or by a
// module loaded before jest.resetModules) reads the same data as a fresh one, as a file would.
function open(name) {
  const all = databases();
  if (!all.has(name)) all.set(name, new DatabaseSync(':memory:'));
  return all.get(name);
}

function wrap(name) {
  const db = { prepare: (sql) => open(name).prepare(sql), exec: (sql) => open(name).exec(sql) };
  return {
    execAsync: async (sql) => { db.exec(sql); },
    runAsync: async (sql, ...params) => {
      const result = db.prepare(sql).run(...flat(params));
      return { lastInsertRowId: Number(result.lastInsertRowid), changes: Number(result.changes) };
    },
    getAllAsync: async (sql, ...params) => db.prepare(sql).all(...flat(params)).map((row) => ({ ...row })),
    getFirstAsync: async (sql, ...params) => {
      const row = db.prepare(sql).get(...flat(params));
      return row ? { ...row } : null;
    },
  };
}

module.exports = {
  openDatabaseAsync: async (name) => wrap(name),
  /** Tests only: forget every database, as a fresh install would. */
  __reset: () => {
    for (const db of databases().values()) db.close();
    databases().clear();
  },
};
