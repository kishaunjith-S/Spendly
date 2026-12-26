import test from 'node:test';
import assert from 'node:assert/strict';
import { formatRupees } from '../src/index.js';

const cases = [
  ['0.00', '₹0'], ['-0.00', '₹0'], ['40', '₹40'], ['999.00', '₹999'],
  ['1000.00', '₹1,000'], ['84250.00', '₹84,250'], ['125000.00', '₹1,25,000'],
  ['10000000.00', '₹1,00,00,000'], ['250.5', '₹250.50'], ['0.05', '₹0.05'],
  ['-6000.00', '−₹6,000'], ['007.00', '₹7'],
  ['99999999999999999.99', '₹99,99,99,99,99,99,99,999.99'],
];
for (const [input, expected] of cases)
  test(`${input} becomes ${expected}`, () => assert.equal(formatRupees(input), expected));

test('income can show a plus, but zero never does', () => {
  assert.equal(formatRupees('62000.00', { showPlus: true }), '+₹62,000');
  assert.equal(formatRupees('0.00', { showPlus: true }), '₹0');
});

for (const bad of [250, null, undefined, '', '1,000', '1.234', 'abc', '1e5', ' 5', '.5', '5.'])
  test(`rejects ${JSON.stringify(bad)}`, () => assert.throws(() => formatRupees(bad), TypeError));
