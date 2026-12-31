import { resolveApiUrl } from '../src/api/address';
import { createClient } from '../src/api/client';
import { toApiError } from '../src/api/errors';
import { fetchHealth } from '../src/api/health';

/** A fake network for Axios: answers every request with the given status, body and headers. */
function answer(status, data, headers = {}) {
  const seen = [];
  const adapter = async (config) => {
    seen.push(config);
    const response = { status, data, headers, config, statusText: '' };
    if (status >= 200 && status < 300) return response;
    const error = new Error(`Request failed with status code ${status}`);
    Object.assign(error, { isAxiosError: true, config, response });
    throw error;
  };
  return { adapter, seen };
}

describe('API address', () => {
  it('uses EXPO_PUBLIC_API_URL when set, without a trailing slash', () => {
    expect(resolveApiUrl({ envUrl: 'https://api.example.test/', hostUri: '192.168.1.5:8081' }))
      .toBe('https://api.example.test');
  });

  it("otherwise uses the computer running Expo, on the backend's port", () => {
    expect(resolveApiUrl({ hostUri: '192.168.88.3:8081' })).toBe('http://192.168.88.3:8080');
  });

  it('falls back to this computer when nothing is known', () => {
    expect(resolveApiUrl({})).toBe('http://localhost:8080');
  });
});

describe('API errors', () => {
  it('no answer at all is a network error', () => {
    const error = toApiError(Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' }));
    expect(error).toMatchObject({ kind: 'network', title: "Can't reach Spendly" });
  });

  it('a slow answer is a timeout', () => {
    const error = toApiError(Object.assign(new Error('timeout'), { isAxiosError: true, code: 'ECONNABORTED' }));
    expect(error.kind).toBe('timeout');
  });

  it('a problem body keeps its code, wording and request ID', () => {
    const error = toApiError({
      isAxiosError: true,
      response: {
        status: 401,
        headers: { 'x-request-id': 'req-1' },
        data: { code: 'unauthenticated', title: 'Please log in', detail: 'Log in and try again.', status: 401, requestId: 'req-1' },
      },
    });
    expect(error).toEqual({
      kind: 'problem', status: 401, code: 'unauthenticated', title: 'Please log in',
      detail: 'Log in and try again.', requestId: 'req-1', fieldErrors: {},
    });
  });

  it('validation errors become a message per field', () => {
    const error = toApiError({
      isAxiosError: true,
      response: {
        status: 400,
        headers: {},
        data: {
          code: 'validation', title: 'Some fields need attention', detail: 'Check the highlighted fields and try again.',
          status: 400, requestId: 'req-2',
          errors: [{ field: 'amount', message: 'must be greater than 0' }, { field: 'name', message: 'must not be blank' }],
        },
      },
    });
    expect(error.fieldErrors).toEqual({ amount: 'must be greater than 0', name: 'must not be blank' });
  });

  it('an answer that is not a problem body reveals nothing raw', () => {
    const error = toApiError({
      isAxiosError: true,
      response: { status: 502, headers: { 'x-request-id': 'req-3' }, data: '<html>Bad gateway</html>' },
    });
    expect(error).toMatchObject({ kind: 'unexpected', status: 502, requestId: 'req-3', title: 'Something went wrong' });
    expect(JSON.stringify(error)).not.toContain('html');
  });

  it('a bug in the app is unexpected, without its message', () => {
    const error = toApiError(new TypeError('secret internal detail'));
    expect(error.kind).toBe('unexpected');
    expect(JSON.stringify(error)).not.toContain('secret');
  });
});

describe('API client', () => {
  it('sends a safe request ID and uses the base address', async () => {
    const { adapter, seen } = answer(200, { status: 'UP' });
    await createClient('http://192.168.88.3:8080', { adapter }).get('/api/v1/health');
    expect(seen[0].baseURL).toBe('http://192.168.88.3:8080');
    expect(seen[0].headers['X-Request-Id']).toMatch(/^[A-Za-z0-9-]{1,64}$/);
    expect(seen[0].timeout).toBe(10000);
  });

  it('gives each request its own ID', async () => {
    const { adapter, seen } = answer(200, {});
    const client = createClient('http://x', { adapter });
    await client.get('/a');
    await client.get('/b');
    expect(seen[0].headers['X-Request-Id']).not.toBe(seen[1].headers['X-Request-Id']);
  });

  it('turns failures into API errors', async () => {
    const { adapter } = answer(401, { code: 'unauthenticated', title: 'Please log in', detail: 'Log in and try again.', status: 401 });
    await expect(createClient('http://x', { adapter }).get('/api/v1/accounts'))
      .rejects.toMatchObject({ kind: 'problem', code: 'unauthenticated' });
  });
});

describe('health check', () => {
  it('is up when the backend says UP', async () => {
    const { adapter } = answer(200, { status: 'UP' });
    await expect(fetchHealth(createClient('http://x', { adapter }))).resolves.toBe('up');
  });

  it('is down, not an error, when the backend says its database is DOWN', async () => {
    const { adapter } = answer(503, { status: 'DOWN' });
    await expect(fetchHealth(createClient('http://x', { adapter }))).resolves.toBe('down');
  });

  it('fails with a network error when nothing answers', async () => {
    const adapter = async (config) => {
      throw Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK', config });
    };
    await expect(fetchHealth(createClient('http://x', { adapter }))).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('History filters as request parameters', () => {
  // Imported here so a missing module fails only these tests.
  const { NO_FILTERS, activeCount, filterParams } = require('../src/transactions/filters');

  it('sends only the sort when nothing is chosen', () => {
    expect(filterParams(NO_FILTERS, '2026-12-31')).toEqual({ sort: 'newest' });
  });

  it('turns this month and last month into dates', () => {
    expect(filterParams({ ...NO_FILTERS, dates: 'thisMonth' }, '2026-12-31'))
      .toMatchObject({ from: '2026-12-01', to: '2026-12-31' });
    expect(filterParams({ ...NO_FILTERS, dates: 'lastMonth' }, '2026-12-31'))
      .toMatchObject({ from: '2026-11-01', to: '2026-11-30' });
    expect(filterParams({ ...NO_FILTERS, dates: 'lastMonth' }, '2027-01-15'))
      .toMatchObject({ from: '2026-12-01', to: '2026-12-31' });
    expect(filterParams({ ...NO_FILTERS, dates: 'lastMonth' }, '2028-03-02'))
      .toMatchObject({ from: '2028-02-01', to: '2028-02-29' });
  });

  it('sends the rest by the server’s names, amounts as text', () => {
    expect(filterParams({ ...NO_FILTERS, search: '  café ', type: 'transfers', categoryIds: ['food', 'rent'],
      accountId: 'cash1', amountFrom: '₹1,000', amountTo: '2500.5', sort: 'largest', dates: 'custom',
      from: '2026-12-01', to: null }, '2026-12-31')).toEqual({ search: 'café', type: 'transfer',
      categoryId: ['food', 'rent'], accountId: 'cash1', amountFrom: '1000.00', amountTo: '2500.50', sort: 'largest',
      from: '2026-12-01' });
  });

  it('counts the chosen filters, not the search or sort', () => {
    expect(activeCount(NO_FILTERS)).toBe(0);
    expect(activeCount({ ...NO_FILTERS, search: 'x', sort: 'oldest', dates: 'thisMonth', type: 'income',
      categoryIds: ['a', 'b'], amountFrom: '10' })).toBe(4);
  });
});
