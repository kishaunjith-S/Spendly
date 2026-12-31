// Every failure becomes one shape, so screens never deal with raw errors:
// { kind, status, code, title, detail, requestId, fieldErrors }
// kind is 'network' (no answer), 'timeout', 'problem' (a Spendly error) or 'unexpected'.

const WORDING = {
  network: ["Can't reach Spendly", 'Check your connection and try again.'],
  timeout: ['Spendly is taking too long', 'Please try again in a moment.'],
  unexpected: ['Something went wrong', 'Please try again.'],
};

function plain(kind, extra = {}) {
  const [title, detail] = WORDING[kind];
  return { kind, status: null, code: null, title, detail, requestId: null, fieldErrors: {}, ...extra };
}

/** A Phase 3 error body: application/problem+json with a code and a title. */
function isProblem(data) {
  return data !== null && typeof data === 'object' && typeof data.code === 'string' && typeof data.title === 'string';
}

export function toApiError(error) {
  if (error?.kind && error?.title) return error; // already converted
  if (!error?.isAxiosError) return plain('unexpected'); // a bug: its message stays out of the screen

  const response = error.response;
  if (!response) {
    return plain(error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' ? 'timeout' : 'network');
  }

  const { status, data, headers = {} } = response;
  const headerId = headers['x-request-id'] ?? null;
  if (!isProblem(data)) return plain('unexpected', { status, requestId: headerId });

  const fieldErrors = Object.fromEntries((data.errors ?? []).map(({ field, message }) => [field, message]));
  return {
    kind: 'problem',
    status,
    code: data.code,
    title: data.title,
    detail: data.detail ?? '',
    requestId: data.requestId ?? headerId,
    fieldErrors,
  };
}

/** True when no answer came back at all, which usually means there's no connection. */
export function isOffline(error) {
  return toApiError(error).kind === 'network';
}
