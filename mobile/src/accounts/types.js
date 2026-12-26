// The six account types, in the order the Add an account screen shows them.
export const ACCOUNT_TYPES = [
  { id: 'savings', label: 'Savings' },
  { id: 'current', label: 'Current' },
  { id: 'cash', label: 'Cash' },
  { id: 'credit_card', label: 'Credit card' },
  { id: 'wallet', label: 'Digital wallet' },
  { id: 'other', label: 'Other' },
];

export function typeLabel(id) {
  return ACCOUNT_TYPES.find((type) => type.id === id)?.label ?? 'Other';
}
