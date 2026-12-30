// The six account types, in the order the Add an account screen shows them, with the icon
// from design/screens/parts.js that stands for each one in lists.
export const ACCOUNT_TYPES = [
  { id: 'savings', label: 'Savings', icon: 'bank' },
  { id: 'current', label: 'Current', icon: 'bank' },
  { id: 'cash', label: 'Cash', icon: 'cash' },
  { id: 'credit_card', label: 'Credit card', icon: 'card' },
  { id: 'wallet', label: 'Digital wallet', icon: 'wallet' },
  { id: 'other', label: 'Other', icon: 'more' },
];

const typeOf = (id) => ACCOUNT_TYPES.find((type) => type.id === id) ?? ACCOUNT_TYPES.at(-1);

export function typeLabel(id) {
  return typeOf(id).label;
}

export function typeIcon(id) {
  return typeOf(id).icon;
}
