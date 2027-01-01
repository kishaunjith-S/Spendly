// Fonts load instantly in tests.
jest.mock('@expo-google-fonts/figtree', () => ({
  useFonts: () => [true, null],
  Figtree_400Regular: 1,
  Figtree_500Medium: 2,
  Figtree_600SemiBold: 3,
}));

// No real network in tests: every client talks to the shared fake in test/mockHttp.js.
jest.mock('../src/api/client', () => {
  const actual = jest.requireActual('../src/api/client');
  const http = require('./mockHttp');
  return { ...actual, api: http, publicApi: http };
});
jest.mock('../src/api/authed', () => ({ authedApi: require('./mockHttp') }));

// SecureStore keeps values in memory in tests.
jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    __store: store,
    getItemAsync: jest.fn(async (key) => (store.has(key) ? store.get(key) : null)),
    setItemAsync: jest.fn(async (key, value) => void store.set(key, value)),
    deleteItemAsync: jest.fn(async (key) => void store.delete(key)),
  };
});

// The phone makes real UUIDs; Node's own generator stands in for it.
jest.mock('expo-crypto', () => ({ randomUUID: () => require('crypto').randomUUID() }));

// The queue's SQLite runs on Node's built-in SQLite, with a fresh database for every test.
jest.mock('expo-sqlite', () => require('./fakeSqlite'));

// What the app keeps for offline viewing, in memory.
jest.mock('expo-sqlite/kv-store', () => require('./fakeKvStore'));

// The connection is up unless a test turns it off.
jest.mock('@react-native-community/netinfo', () => require('./fakeNetInfo'));

// A test ends only once its uploads have finished, so they never answer the next test's mocks.
afterEach(async () => {
  const { sync } = require('../src/offline/sync');
  sync.stop();
  await sync.__idle();
  sync.stop(); // and no retry left waiting for later
});

beforeEach(() => {
  require('./fakeSqlite').__reset();
  require('../src/offline/db').__resetDb();
  require('../src/offline/sync').sync.__reset();
  require('./fakeNetInfo').__reset();
  require('./fakeKvStore').__reset();
  require('@tanstack/react-query').onlineManager.setOnline(true);
  const http = require('./mockHttp');
  Object.values(http).forEach((fn) => fn.mockReset());
  require('expo-secure-store').__store.clear();
  require('../src/auth/session').session.__reset();
});
