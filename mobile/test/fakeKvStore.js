// expo-sqlite/kv-store in tests: an AsyncStorage-style store in memory. It lives on globalThis,
// so it survives the app "restarting" within a test, and __reset gives each test a fresh one.
const KEY = '__spendlyFakeKvStore';
const store = () => {
  globalThis[KEY] ??= new Map();
  return globalThis[KEY];
};

const Storage = {
  getItem: async (key) => (store().has(key) ? store().get(key) : null),
  setItem: async (key, value) => { store().set(key, value); },
  removeItem: async (key) => { store().delete(key); },
  clear: async () => { store().clear(); },
};

module.exports = { __esModule: true, default: Storage, Storage, __reset: () => store().clear(), __store: store };
