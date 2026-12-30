// Native tests never draw web pages, but Expo Router's web-only tabs import react-dom, and
// loading the real web renderer added about 12 seconds to every test file. This stand-in has
// only what those imports touch.
module.exports = {
  flushSync: (callback) => callback(),
  createPortal: (children) => children,
};
