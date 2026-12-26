// Amounts stay as text from start to finish. JavaScript numbers can't hold every
// decimal exactly, so converting one could change someone's balance.

const AMOUNT = /^(-?)(\d+)(?:\.(\d{1,2}))?$/;

/** Indian grouping: the last three digits together, then pairs. '125000' becomes '1,25,000'. */
function groupIndian(digits) {
  if (digits.length <= 3) return digits;
  const pairs = digits.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',');
  return `${pairs},${digits.slice(-3)}`;
}

/** Formats an amount such as '125000.00' for display as '₹1,25,000'. */
export function formatRupees(amount, { showPlus = false } = {}) {
  const match = typeof amount === 'string' ? AMOUNT.exec(amount) : null;
  // The amount is left out of the message so it can't end up in logs.
  if (!match) throw new TypeError('Amount must be text such as "250.00"');

  const [, minus, whole, decimals = ''] = match;
  const rupees = whole.replace(/^0+(?=\d)/, '');
  const paise = decimals.padEnd(2, '0');
  const isZero = rupees === '0' && paise === '00';

  let sign = '';
  if (!isZero && minus) sign = '−';
  else if (!isZero && showPlus) sign = '+';

  return `${sign}₹${groupIndian(rupees)}${paise === '00' ? '' : `.${paise}`}`;
}
