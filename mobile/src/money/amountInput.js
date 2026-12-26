// Turns what someone types into an amount as text, such as '18500.00', and back.
// It works on the characters only: a JavaScript number could change the paise.
import { formatRupees } from '@spendly/design';

const TYPED = /^(-?)(\d{1,17})(?:\.(\d{1,2}))?$/;
export const AMOUNT_ERROR = 'Enter an amount such as 1,250.50';

/**
 * { amount } for a valid entry (null if the box is empty), or { error }.
 * owed: the box asks what is owed on a card, so the amount is stored as negative.
 */
export function readAmount(typed, { allowMinus = false, owed = false } = {}) {
  const cleaned = String(typed ?? '').replace(/[₹,\s]/g, '');
  if (cleaned === '') return { amount: null };
  const match = TYPED.exec(cleaned);
  if (!match || (match[1] && !allowMinus)) return { error: AMOUNT_ERROR };

  const [, minus, whole, decimals = ''] = match;
  const rupees = whole.replace(/^0+(?=\d)/, '');
  const paise = decimals.padEnd(2, '0');
  const isZero = rupees === '0' && paise === '00';
  const negative = !isZero && (owed || minus === '-');
  return { amount: `${negative ? '-' : ''}${rupees}.${paise}` };
}

/** A stored amount, ready to edit in a box. */
export function amountForField(amount, { owed = false } = {}) {
  let text = amount.endsWith('.00') ? amount.slice(0, -3) : amount;
  if (owed && text.startsWith('-')) text = text.slice(1);
  return text;
}

const MAX_WHOLE_DIGITS = 9;

/**
 * What the Add screen keeps from typed or pasted text: digits and one point, at most two
 * digits after it, no leading zeros. '₹1,250.5' keeps '1250.5'.
 */
export function cleanTyped(text) {
  const kept = String(text ?? '').replace(/[^\d.]/g, '');
  const point = kept.indexOf('.');
  let whole = point === -1 ? kept : kept.slice(0, point);
  const decimals = point === -1 ? null : kept.slice(point + 1).replace(/\./g, '').slice(0, 2);
  whole = whole.replace(/^0+(?=\d)/, '').slice(0, MAX_WHOLE_DIGITS);
  if (decimals === null) return whole;
  return `${whole || '0'}.${decimals}`;
}

/** The kept text as shown while typing: '12500.5' is '₹12,500.5'. Empty stays empty. */
export function showTyped(amount) {
  if (!amount) return '';
  const [whole, decimals] = amount.split('.');
  return `${formatRupees(whole)}${decimals === undefined ? '' : `.${decimals}`}`;
}
