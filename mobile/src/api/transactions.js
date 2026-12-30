// Transaction requests. Amounts are text such as '250.00' both ways; see src/money.
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { ACCOUNTS_KEY } from './accounts';
import { authedApi } from './authed';
import { CATEGORIES_KEY } from './categories';

const data = (response) => response.data;

export const PAGE_SIZE = 50;

export const transactionsApi = {
  create: (body) => authedApi.post('/api/v1/transactions', body).then(data),
  get: (id) => authedApi.get(`/api/v1/transactions/${id}`).then(data),
  update: (id, body) => authedApi.put(`/api/v1/transactions/${id}`, body).then(data),
  remove: (id) => authedApi.delete(`/api/v1/transactions/${id}`).then(data),
  page: (page) => authedApi.get('/api/v1/transactions', { params: { page, size: PAGE_SIZE } }).then(data),
};

export const TRANSACTIONS_KEY = ['transactions'];

/** History's pages, loaded one after another as the person scrolls. */
export function useTransactionPages() {
  return useInfiniteQuery({
    queryKey: [...TRANSACTIONS_KEY, 'pages'],
    queryFn: ({ pageParam }) => transactionsApi.page(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  });
}

export function useTransaction(id) {
  return useQuery({ queryKey: [...TRANSACTIONS_KEY, 'one', id], queryFn: () => transactionsApi.get(id) });
}

/** After money moves, balances, History and the most-used categories may all have changed. */
export function afterMoneyChange(queryClient) {
  return Promise.all([ACCOUNTS_KEY, TRANSACTIONS_KEY, CATEGORIES_KEY].map((queryKey) =>
    queryClient.invalidateQueries({ queryKey })));
}

/** The toast wording for accounts a change brought back from the archive. */
export function reopenedNote(reopened) {
  return (reopened ?? []).map((a) => ` ${a.name} was reopened because its balance isn't zero any more.`).join('');
}
