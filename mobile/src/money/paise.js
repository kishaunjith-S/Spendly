// Adding amounts. Text such as '86300.00' becomes whole paise in a BigInt, is added, and
// becomes text again, so no JavaScript number ever touches someone's money.

const AMOUNT = /^(-?)(\d+)(?:\.(\d{1,2}))?$/;

/** '1250.50' → 125050n. Throws on anything that isn't an amount. */
export function toPaise(text) {
  const match = AMOUNT.exec(String(text));
  // The amount is left out of the message so it can't end up in logs.
  if (!match) throw new TypeError('Amount must be text such as "250.00"');
  const [, minus, whole, decimals = ''] = match;
  const paise = BigInt(whole) * 100n + BigInt(decimals.padEnd(2, '0'));
  return minus ? -paise : paise;
}

/** 125050n → '1250.50'; negative amounts keep a leading minus. */
export function fromPaise(paise) {
  const negative = paise < 0n;
  const size = negative ? -paise : paise;
  const text = `${size / 100n}.${String(size % 100n).padStart(2, '0')}`;
  return negative ? `-${text}` : text;
}

export function addRupees(a, b) {
  return fromPaise(toPaise(a) + toPaise(b));
}
