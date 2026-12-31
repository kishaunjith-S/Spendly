// How something was paid (Phase 1 design, section 4). Optional on every transaction.
export const PAYMENT_METHODS = [
  ['upi', 'UPI'], ['cash', 'Cash'], ['debit_card', 'Debit card'], ['credit_card', 'Credit card'],
  ['neft', 'NEFT'], ['imps', 'IMPS'], ['rtgs', 'RTGS'], ['other', 'Other'],
];

export function paymentLabel(value) {
  return PAYMENT_METHODS.find(([id]) => id === value)?.[1] ?? 'Not set';
}
