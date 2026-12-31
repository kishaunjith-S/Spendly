// From, To, When and "Balances afterwards" (the Move money and Pay card bill mockups), shared by
// a new transfer and editing a saved one.
import { formatRupees } from '@spendly/design';
import { View } from 'react-native';

import { AppText } from '../components/AppText';
import { readAmount } from '../money/amountInput';
import { deviceTimeZone, todayIn } from '../money/dates';
import { fromPaise, toPaise } from '../money/paise';
import { useTheme } from '../theme/useTheme';
import { PickerField } from './PickerField';
import { accountOptions } from './QuickDetails';
import { WhenField } from './WhenField';

export const NOT_SPENDING = 'This isn’t counted as spending.';
export const CARD_BILL_NOTE = 'Records a payment you’ve made. Your card purchases are already counted.';
export const SAME_ACCOUNT = 'Choose two different accounts.';

/**
 * Starting accounts: From is the open account with the most money that isn't a credit card (or
 * the card being paid), To is the card being paid or else the first other open account.
 */
export function defaultAccounts(accounts, to) {
  const open = (accounts ?? []).filter((a) => !a.archived);
  const richest = (list) => [...list].sort((a, b) => {
    const diff = toPaise(b.balance) - toPaise(a.balance);
    return diff > 0n ? 1 : diff < 0n ? -1 : 0;
  })[0];
  const from = richest(open.filter((a) => a.type !== 'credit_card' && a.id !== to)) ?? open.find((a) => a.id !== to);
  const toId = to && open.some((a) => a.id === to) ? to : open.find((a) => a.id !== from?.id)?.id;
  return { fromAccountId: from?.id ?? null, toAccountId: toId ?? null };
}

/**
 * What a transfer does to one account's balance, in paise: nothing before the account's
 * starting date (money rule 3), minus on From, plus on To.
 */
function effect(account, transfer) {
  if (!transfer?.amount || transfer.localDate < account.openingDate) return 0n;
  if (account.id === transfer.fromAccountId) return -toPaise(transfer.amount);
  if (account.id === transfer.toAccountId) return toPaise(transfer.amount);
  return 0n;
}

/**
 * [{ id, name, was, now }] for From and To. When editing, `saved` is the transfer as stored: its
 * own effect is taken back out first, so "was" is the balance without it.
 */
export function balancesAfter(accounts, values, saved) {
  const amount = readAmount(values.amount).amount;
  const current = { amount: amount && !amount.startsWith('-') ? amount : null, fromAccountId: values.fromAccountId,
    toAccountId: values.toAccountId, localDate: todayIn(deviceTimeZone(), values.when) };
  const ids = [values.fromAccountId, values.toAccountId].filter((id, i, all) => id && all.indexOf(id) === i);
  return ids.map((id) => (accounts ?? []).find((a) => a.id === id)).filter(Boolean).map((account) => {
    const was = toPaise(account.balance) - effect(account, saved);
    return { id: account.id, name: account.name, was: fromPaise(was), now: fromPaise(was + effect(account, current)) };
  });
}

/** values: { amount, fromAccountId, toAccountId, when }. onChange gets the whole new set. */
export function TransferFields({ values, onChange, accounts, errors = {}, saved }) {
  const theme = useTheme();
  const rows = balancesAfter(accounts, values, saved);
  return (
    <>
      {/* PickerField grows to fill a row (it's made for pairs), so each sits in a row of its own. */}
      <View style={{ flexDirection: 'row' }}>
        <PickerField label="From" options={accountOptions(accounts, values.fromAccountId)} value={values.fromAccountId}
          error={errors.fromAccountId} onChange={(fromAccountId) => onChange({ ...values, fromAccountId })} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        <PickerField label="To" options={accountOptions(accounts, values.toAccountId)} value={values.toAccountId}
          error={errors.toAccountId} onChange={(toAccountId) => onChange({ ...values, toAccountId })} />
      </View>
      <WhenField value={values.when} onChange={(when) => onChange({ ...values, when })} />
      {rows.length ? (
        <View style={{ gap: theme.space.sm }}>
          <AppText variant="small">Balances afterwards</AppText>
          {rows.map((row) => (
            <View key={row.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <AppText>{row.name}</AppText>
                <AppText variant="small" color="textMuted">{`was ${formatRupees(row.was)}`}</AppText>
              </View>
              <AppText variant="strong" style={{ fontVariant: ['tabular-nums'] }}>{formatRupees(row.now)}</AppText>
            </View>
          ))}
        </View>
      ) : null}
    </>
  );
}
