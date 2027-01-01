// Shared test setup for a person who is already logged in.
import * as SecureStore from 'expo-secure-store';

import { REFRESH_KEY } from '../src/auth/session';
import http from './mockHttp';

const EXPENSE = [['food', 'Food', 'food'], ['groceries', 'Groceries', 'groceries'], ['transport', 'Transport', 'transport'],
  ['fuel', 'Fuel', 'fuel'], ['shopping', 'Shopping', 'shopping'], ['entertainment', 'Entertainment', 'entertainment'],
  ['health', 'Health', 'health'], ['education', 'Education', 'education'], ['rent', 'Rent', 'home'],
  ['bills', 'Bills', 'bills'], ['travel', 'Travel', 'travel'], ['subscriptions', 'Subscriptions', 'subscriptions'],
  ['care', 'Personal Care', 'personal-care'], ['invest', 'Investments', 'investments'], ['other', 'Other', 'more']];
const INCOME = [['salary', 'Salary', 'salary'], ['freelance', 'Freelancing', 'freelancing'], ['business', 'Business', 'business'],
  ['interest', 'Interest', 'interest'], ['returns', 'Investments', 'investments'], ['gifts', 'Gifts', 'gifts'],
  ['otherIncome', 'Other', 'more']];
const category = (kind) => ([id, name, icon], i) => ({ id, kind, name, icon, colour: 'blue', position: i + 1,
  fallback: name === 'Other', archived: false, recentUses: 0, version: 0 });

/** The 22 default categories, as the server lists them for a new person. */
export const CATEGORIES = [...EXPENSE.map(category('expense')), ...INCOME.map(category('income'))];

export const EMPTY_PAGE = { items: [], page: 0, size: 50, hasMore: false, dayTotals: [] };

export const PROFILE = { id: 'u1', name: 'Meera', email: 'meera@example.test', timeZone: 'Asia/Kolkata', emailVerified: true };

/** A stored login that the server accepts, then answers /me with the profile. */
export async function loggedIn(profile = PROFILE) {
  await SecureStore.setItemAsync(REFRESH_KEY, 'stored-refresh');
  http.post.mockImplementation(async (url) => {
    if (url === '/api/v1/auth/refresh') return { data: { accessToken: 'access-1', refreshToken: 'refresh-2', expiresIn: 900 } };
    throw new Error(`Unexpected POST ${url}`);
  });
  for (const method of ['patch', 'put', 'delete']) {
    http[method].mockImplementation(async (url) => {
      throw new Error(`Unexpected ${method.toUpperCase()} ${url}`);
    });
  }
  http.get.mockImplementation(async (url, config) => {
    if (url === '/api/v1/me') return { data: profile };
    if (url === '/api/v1/health') return { data: { status: 'UP' } };
    if (url === '/api/v1/accounts') return { data: { accounts: [], total: '0.00', cardDues: '0.00' } };
    if (url === '/api/v1/categories') return { data: { categories: CATEGORIES } };
    if (url === '/api/v1/transactions') return { data: EMPTY_PAGE };
    if (url === '/api/v1/budgets') return { data: { month: config.params.month, overall: null, categories: [] } };
    if (url === '/api/v1/transactions/summary') {
      return { data: { month: config.params.month, spending: '0.00', income: '0.00', categories: [], firstMonth: null } };
    }
    throw new Error(`Unexpected GET ${url}`);
  });
}

/**
 * Retries an async check until it passes, letting the screen update in between. For checks that
 * read the queue (an async read), which waitFor's callback can't do without overlapping act().
 */
export async function eventually(check, { timeout = 3000 } = {}) {
  const { act } = require('expo-router/testing-library');
  // renderRouter turns on Jest's fake timers, so time is moved on by hand; otherwise it's real.
  const fake = () => Boolean(setTimeout.clock);
  const step = 20;
  let waited = 0;
  for (;;) {
    try {
      return await check();
    } catch (error) {
      if (waited > timeout) throw error;
      waited += step;
      await act(async () => {
        if (fake()) jest.advanceTimersByTime(step);
        else await new Promise((resolve) => { setTimeout(resolve, step); });
      });
    }
  }
}
