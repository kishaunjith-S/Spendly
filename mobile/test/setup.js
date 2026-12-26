// Fonts load instantly in tests.
jest.mock('@expo-google-fonts/figtree', () => ({
  useFonts: () => [true, null],
  Figtree_400Regular: 1,
  Figtree_500Medium: 2,
  Figtree_600SemiBold: 3,
}));

// No real network in tests: each test says what the backend answers.
jest.mock('../src/api/client', () => ({ api: { get: jest.fn() }, createClient: jest.requireActual('../src/api/client').createClient }));
