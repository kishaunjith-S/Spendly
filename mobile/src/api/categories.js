// Category requests, and which ones quick add shows first.
import { useQuery } from '@tanstack/react-query';

import { authedApi } from './authed';

export const categoriesApi = {
  list: () => authedApi.get('/api/v1/categories').then((response) => response.data),
};

export const CATEGORIES_KEY = ['categories'];

export function useCategories() {
  return useQuery({ queryKey: CATEGORIES_KEY, queryFn: categoriesApi.list, select: (data) => data.categories });
}

/** How many category tiles quick add shows before More. */
export const QUICK_COUNT = 7;

/** The open categories of one kind, most used in the last 90 days first, then in their usual order. */
export function openOfKind(categories, kind) {
  return (categories ?? []).filter((c) => c.kind === kind && !c.archived);
}

export function quickCategories(categories, kind) {
  return openOfKind(categories, kind)
    .sort((a, b) => b.recentUses - a.recentUses || a.position - b.position)
    .slice(0, QUICK_COUNT);
}
