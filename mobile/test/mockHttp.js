// One fake backend shared by every API client in screen tests. Each test says what it answers.
module.exports = { get: jest.fn(), post: jest.fn(), patch: jest.fn(), put: jest.fn(), delete: jest.fn() };
