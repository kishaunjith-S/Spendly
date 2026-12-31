// History's search, filters and sort: what the person chose, and the request parameters the
// server reads (see TransactionQuery on the server). Held at the root so they survive a trip to
// the Filters screen and back.
import { createContext, createElement, useContext, useEffect, useMemo, useState } from 'react';

import { readAmount } from '../money/amountInput';

export const NO_FILTERS = {
  search: '', dates: 'all', from: null, to: null, type: 'all', categoryIds: [], accountId: null,
  amountFrom: '', amountTo: '', sort: 'newest',
};

export const SORTS = [
  { value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' },
  { value: 'largest', label: 'Largest first' }, { value: 'smallest', label: 'Smallest first' },
];

const TYPES = { expenses: 'expense', income: 'income', transfers: 'transfer' };

const pad = (n) => String(n).padStart(2, '0');

/** The first and last day of a month, as 'YYYY-MM-DD'. */
function monthRange(year, month) {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(last)}` };
}

/** The chosen dates as from and to, for today in the phone's time zone. */
function dateRange(filters, today) {
  const [year, month] = today.split('-').map(Number);
  if (filters.dates === 'thisMonth') return { from: `${year}-${pad(month)}-01`, to: today };
  if (filters.dates === 'lastMonth') return month === 1 ? monthRange(year - 1, 12) : monthRange(year, month - 1);
  if (filters.dates === 'custom') return { from: filters.from, to: filters.to };
  return {};
}

/** An amount box as the server's text, or nothing when it's empty or not an amount. */
function amountParam(typed) {
  const { amount } = readAmount(typed);
  return amount && !amount.startsWith('-') ? amount : undefined;
}

/** The request parameters, leaving out everything not chosen. */
export function filterParams(filters, today) {
  const { from, to } = dateRange(filters, today);
  const params = {
    search: filters.search.trim() || undefined,
    from: from || undefined,
    to: to || undefined,
    type: TYPES[filters.type],
    categoryId: filters.categoryIds.length ? filters.categoryIds : undefined,
    accountId: filters.accountId || undefined,
    amountFrom: amountParam(filters.amountFrom),
    amountTo: amountParam(filters.amountTo),
    sort: filters.sort,
  };
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined));
}

/** How many filters are on, for "Filters, 2". Search and sort aren't filters. */
export function activeCount(filters) {
  return [
    filters.dates !== 'all', filters.type !== 'all', filters.categoryIds.length > 0, Boolean(filters.accountId),
    Boolean(amountParam(filters.amountFrom) || amountParam(filters.amountTo)),
  ].filter(Boolean).length;
}

/** Sorted by amount, History is one flat list with the date on each row. */
export function byAmount(filters) {
  return filters.sort === 'largest' || filters.sort === 'smallest';
}

const FiltersContext = createContext([NO_FILTERS, () => {}]);

/** resetKey: filters go back to none when it changes, so the next person never sees a search. */
export function HistoryFiltersProvider({ resetKey, children }) {
  const [filters, setFilters] = useState(NO_FILTERS);
  useEffect(() => setFilters(NO_FILTERS), [resetKey]);
  const value = useMemo(() => [filters, setFilters], [filters]);
  return createElement(FiltersContext.Provider, { value }, children);
}

export function useHistoryFilters() {
  return useContext(FiltersContext);
}
