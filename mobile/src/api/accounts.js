// Account requests. Amounts are text such as '18500.00' both ways; see src/money.
import { useQuery } from '@tanstack/react-query';

import { authedApi } from './authed';

const data = (response) => response.data;

export const accountsApi = {
  list: (includeArchived = false) =>
    authedApi.get('/api/v1/accounts', includeArchived ? { params: { includeArchived: true } } : undefined).then(data),
  get: (id) => authedApi.get(`/api/v1/accounts/${id}`).then(data),
  create: (details) => authedApi.post('/api/v1/accounts', details).then(data),
  update: (id, details) => authedApi.put(`/api/v1/accounts/${id}`, details).then(data),
  archive: (id) => authedApi.post(`/api/v1/accounts/${id}/archive`, {}).then(data),
  restore: (id) => authedApi.post(`/api/v1/accounts/${id}/restore`, {}).then(data),
};

/** Every screen showing accounts shares this, so one refresh updates them all. */
export const ACCOUNTS_KEY = ['accounts'];

export function useAccounts({ includeArchived = false } = {}) {
  return useQuery({ queryKey: [...ACCOUNTS_KEY, { includeArchived }], queryFn: () => accountsApi.list(includeArchived) });
}

export function useAccount(id) {
  return useQuery({ queryKey: [...ACCOUNTS_KEY, 'one', id], queryFn: () => accountsApi.get(id) });
}
