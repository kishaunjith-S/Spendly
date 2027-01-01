// Transaction requests. Amounts are text such as '250.00' both ways; see src/money.
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';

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
  // indexes: null sends categoryId=a&categoryId=b, which the server reads as a list.
  page: (page, params = {}) => authedApi.get('/api/v1/transactions',
    { params: { ...params, page, size: PAGE_SIZE }, paramsSerializer: { indexes: null } }).then(data),
  /** Home's month: spending, income and spending per category. month is 'YYYY-MM'. */
  summary: (month) => authedApi.get('/api/v1/transactions/summary', { params: { month } }).then(data),
  /** Home's Recent: the five newest in the month. */
  recent: ({ from, to }) => authedApi.get('/api/v1/transactions',
    { params: { from, to, sort: 'newest', page: 0, size: 5 } }).then(data),
  count: (params = {}) => authedApi.get('/api/v1/transactions/count',
    { params, paramsSerializer: { indexes: null } }).then(data),
};

export const TRANSACTIONS_KEY = ['transactions'];

/**
 * History's pages for a search and filters, loaded one after another as the person scrolls.
 * The last results stay on screen while new ones load, so the search box never disappears.
 */
export function useTransactionPages(params = {}) {
  return useInfiniteQuery({
    queryKey: [...TRANSACTIONS_KEY, 'pages', params],
    queryFn: ({ pageParam }) => transactionsApi.page(pageParam, params),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
}

/** How many transactions these filters find, for "Show 23 results". */
export function useTransactionCount(params, { enabled = true } = {}) {
  return useQuery({ queryKey: [...TRANSACTIONS_KEY, 'count', params], queryFn: () => transactionsApi.count(params),
    enabled, select: (result) => result.count });
}

/** Home's figures for a month (see withPendingSummary for waiting entries). */
export function useSummary(month) {
  return useQuery({ queryKey: [...TRANSACTIONS_KEY, 'summary', month], queryFn: () => transactionsApi.summary(month) });
}

/** The month's five newest transactions, from the server. range: { from, to } of the month. */
export function useRecent(month, range) {
  return useQuery({ queryKey: [...TRANSACTIONS_KEY, 'recent', month], queryFn: () => transactionsApi.recent(range) });
}

export function useTransaction(id, { enabled = true } = {}) {
  return useQuery({ queryKey: [...TRANSACTIONS_KEY, 'one', id], queryFn: () => transactionsApi.get(id), enabled });
}

/** After money moves, balances, History and the most-used categories may all have changed. */
export function afterMoneyChange(queryClient) {
  return Promise.all([ACCOUNTS_KEY, TRANSACTIONS_KEY, CATEGORIES_KEY].map((queryKey) =>
    queryClient.invalidateQueries({ queryKey })));
}

/** The toast wording for accounts a change brought back from the archive. */
export function reopenedNote(reopened) {
  return (reopened ?? []).map((a) => ` ${a.name} was reopened because its balance isn’t zero any more.`).join('');
}
