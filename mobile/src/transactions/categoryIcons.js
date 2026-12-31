// The ready-made icons a category can have: the ones the defaults use, plus four more.
// Names are read out to screen readers, so 'personal-care' is spoken as "personal care".
export const CATEGORY_ICONS = [
  'food', 'groceries', 'transport', 'fuel', 'shopping', 'entertainment', 'health', 'education', 'home', 'bills',
  'travel', 'subscriptions', 'personal-care', 'investments', 'salary', 'freelancing', 'business', 'interest',
  'gifts', 'more', 'coffee', 'pets', 'phone', 'fitness',
];

export const iconLabel = (name) => name.replace(/-/g, ' ');
