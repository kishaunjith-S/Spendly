import test from 'node:test';
import assert from 'node:assert/strict';
import { accounts, balances, budgets, months, netWorth, spentBy, spentTotal, transactions } from '../screens/sample-data.js';

const rupees = (amount) => amount * 100; // sample amounts are whole paise

test('sample spending matches the approved figures', () => {
  assert.equal(spentTotal(transactions), rupees(21480));
  assert.deepEqual(spentBy(transactions), {
    Rent: rupees(9000), Food: rupees(5500), Shopping: rupees(3050), Transport: rupees(2680), Bills: rupees(1250),
  });
});

test('sample account balances add up to the total', () => {
  assert.deepEqual(balances(transactions), {
    'Savings account': rupees(86300), Cash: rupees(2450), 'Digital wallet': rupees(1500), 'Credit card': rupees(-6000),
  });
  assert.equal(netWorth(transactions), rupees(84250));
});

test('every transaction uses an account, category and month that exist', () => {
  for (const item of transactions) {
    assert.ok(item.account in accounts, item.name);
    if (item.type === 'expense') assert.ok(item.category in budgets.categories, item.name);
    if (item.type === 'transfer') assert.ok(item.to in accounts, item.name);
  }
  assert.equal(months.at(-1)[0], 'Dec');
});
