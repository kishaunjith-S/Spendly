// NetInfo in tests: connected unless a test says otherwise with __setConnected(false).
const CONNECTED = { isConnected: true, isInternetReachable: true, type: 'wifi' };
const OFFLINE = { isConnected: false, isInternetReachable: false, type: 'none' };
let state = CONNECTED;
const listeners = new Set();

module.exports = {
  addEventListener(listener) {
    listeners.add(listener);
    listener(state);
    return () => listeners.delete(listener);
  },
  fetch: async () => state,
  __setConnected(connected) {
    state = connected ? CONNECTED : OFFLINE;
    listeners.forEach((listener) => listener(state));
  },
  __reset() {
    state = CONNECTED;
    listeners.clear();
  },
};
