// One set of fictional transactions behind the web app design, so its totals always agree.
// Amounts are whole paise. The real apps get their totals from the backend instead.

const rupees = (amount) => amount * 100;

/** Balance of each account at the start of 1 December. */
export const accounts = {
  'Savings account': { opening: rupees(39860), image: 'bank' },
  Cash: { opening: rupees(2060), image: 'cash' },
  'Digital wallet': { opening: rupees(3000), image: 'wallet' },
  'Credit card': { opening: rupees(-1190), image: 'card' },
};

export const budgets = {
  total: rupees(35000),
  categories: { Rent: rupees(9000), Food: rupees(8000), Shopping: rupees(3000), Transport: rupees(4000), Bills: rupees(2500) },
};

export const images = { Rent: 'home', Food: 'food', Shopping: 'shopping', Transport: 'transport', Bills: 'bills', Salary: 'work' };

const expense = (day, name, category, account, amount) => ({ type: 'expense', day, name, category, account, amount: rupees(amount) });

export const transactions = [
  expense(18, 'Lunch', 'Food', 'Savings account', 250),
  expense(18, 'Metro', 'Transport', 'Savings account', 40),
  expense(17, 'Supermarket', 'Food', 'Credit card', 1120),
  { type: 'transfer', day: 15, name: 'Cash withdrawal', account: 'Savings account', to: 'Cash', amount: rupees(2000) },
  expense(14, 'Metro card', 'Transport', 'Savings account', 500),
  expense(13, 'Dinner', 'Food', 'Savings account', 860),
  expense(12, 'Shoes', 'Shopping', 'Credit card', 1899),
  expense(11, 'Café', 'Food', 'Savings account', 320),
  expense(10, 'Supermarket', 'Food', 'Savings account', 1340),
  expense(9, 'Home store', 'Shopping', 'Digital wallet', 652),
  expense(8, 'Cab', 'Transport', 'Digital wallet', 349),
  expense(7, 'Mobile recharge', 'Bills', 'Savings account', 399),
  expense(6, 'Lunch', 'Food', 'Cash', 410),
  expense(5, 'Book shop', 'Shopping', 'Digital wallet', 499),
  expense(4, 'Train tickets', 'Transport', 'Credit card', 1791),
  expense(3, 'Vegetable market', 'Food', 'Cash', 1200),
  expense(2, 'Electricity', 'Bills', 'Savings account', 851),
  expense(1, 'Rent', 'Rent', 'Savings account', 9000),
  { type: 'income', day: 1, name: 'Salary', category: 'Salary', account: 'Savings account', amount: rupees(62000) },
];

/** Spending in the months before, then December so far. */
export const months = [['Jul', rupees(29400)], ['Aug', rupees(31200)], ['Sep', rupees(33800)], ['Oct', rupees(30100)], ['Nov', rupees(32600)], ['Dec', rupees(21480)]];

const sum = (items) => items.reduce((total, item) => total + item.amount, 0);

export const spentTotal = (items) => sum(items.filter((item) => item.type === 'expense'));

export function spentBy(items) {
  const totals = {};
  for (const { type, category, amount } of items) if (type === 'expense') totals[category] = (totals[category] ?? 0) + amount;
  return totals;
}

export function balances(items) {
  const result = Object.fromEntries(Object.entries(accounts).map(([name, { opening }]) => [name, opening]));
  for (const { type, account, to, amount } of items) {
    result[account] += type === 'income' ? amount : -amount;
    if (type === 'transfer') result[to] += amount;
  }
  return result;
}

export const netWorth = (items) => Object.values(balances(items)).reduce((total, amount) => total + amount, 0);
