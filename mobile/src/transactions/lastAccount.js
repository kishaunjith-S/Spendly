// The account quick add used last on this phone, remembered for each person separately.
import * as store from '../auth/tokenStore';

const key = (userId) => `spendly.lastAccount.${userId}`;

export const lastAccount = {
  get: (userId) => store.getItemAsync(key(userId)),
  set: (userId, accountId) => store.setItemAsync(key(userId), accountId),
};
