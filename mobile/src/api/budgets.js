// Budget requests (Phase 8a). Amounts are text such as '35000.00'; months are 'YYYY-MM'.
import { useQuery } from '@tanstack/react-query';

import { authedApi } from './authed';

const data = (response) => response.data;

export const budgetsApi = {
  month: (month) => authedApi.get('/api/v1/budgets', { params: { month } }).then(data),
  /** categoryId null: the overall budget. amount null: no budget from startMonth on. */
  set: ({ categoryId, amount, startMonth }) => authedApi.put('/api/v1/budgets', { categoryId, amount, startMonth })
    .then(data),
};

export const BUDGETS_KEY = ['budgets'];

/** The budgets in force in a month: { month, overall | null, categories: [{ categoryId, amount, startMonth }] }. */
export function useBudgets(month) {
  return useQuery({ queryKey: [...BUDGETS_KEY, month], queryFn: () => budgetsApi.month(month) });
}

/** A month's budget for one category (or the overall one, with categoryId null), or null. */
export function budgetFor(budgets, categoryId) {
  if (!Array.isArray(budgets?.categories)) return null;
  return categoryId ? budgets.categories.find((b) => b.categoryId === categoryId) ?? null : budgets.overall ?? null;
}
