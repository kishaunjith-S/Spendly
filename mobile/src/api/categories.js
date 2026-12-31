// Category requests, and which ones quick add shows first.
import { useQuery } from '@tanstack/react-query';

import { authedApi } from './authed';

const data = (response) => response.data;

export const categoriesApi = {
  list: ({ includeArchived = false } = {}) => authedApi.get('/api/v1/categories',
    includeArchived ? { params: { includeArchived: true } } : undefined).then(data),
  create: (body) => authedApi.post('/api/v1/categories', body).then(data),
  update: (id, body) => authedApi.put(`/api/v1/categories/${id}`, body).then(data),
  archive: (id) => authedApi.post(`/api/v1/categories/${id}/archive`).then(data),
  restore: (id) => authedApi.post(`/api/v1/categories/${id}/restore`).then(data),
};

export const CATEGORIES_KEY = ['categories'];

/** The open categories, or every one with includeArchived (for the Categories screens). */
export function useCategories({ includeArchived = false } = {}) {
  return useQuery({
    queryKey: includeArchived ? [...CATEGORIES_KEY, 'all'] : CATEGORIES_KEY,
    queryFn: () => categoriesApi.list({ includeArchived }),
    select: (result) => result.categories,
  });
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
