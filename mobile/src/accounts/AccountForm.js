import { formatRupees } from '@spendly/design';
import { View } from 'react-native';

import { Choices } from '../components/Choices';
import { DateField } from '../components/DateField';
import { TextField } from '../components/TextField';
import { useFieldChain } from '../components/useFieldChain';
import { readAmount } from '../money/amountInput';
import { useTheme } from '../theme/useTheme';
import { ACCOUNT_TYPES } from './types';

/** The checks made before an account is sent. A card's amount is what's owed. */
export function checkAccount(values) {
  const errors = {};
  if (!values.name.trim()) errors.name = 'Give the account a name';
  else if (values.name.trim().length > 40) errors.name = 'Use 40 characters or fewer';
  const { error } = readAmount(values.amount, { allowMinus: values.type !== 'credit_card' });
  if (error) errors.amount = error;
  return errors;
}

/** The request body for an account from the form's values. An empty amount means ₹0. */
export function accountDetails(values) {
  const owed = values.type === 'credit_card';
  const { amount } = readAmount(values.amount, { allowMinus: !owed, owed });
  return { name: values.name.trim(), type: values.type, openingBalance: amount ?? '0.00', openingDate: values.openingDate };
}

/** Name, type, starting amount and date. lockType keeps the main Cash account a cash account. */
export function AccountFields({ form, latestDate, lockType, onDone }) {
  const theme = useTheme();
  const chain = useFieldChain(2, onDone);
  const owed = form.values.type === 'credit_card';
  const example = readAmount(form.values.amount, { owed: true }).amount;
  const owedHelp = `Shown as ${formatRupees(example && example !== '0.00' ? example : '-6000.00')}, because it’s money you owe.`;
  return (
    <>
      {lockType ? null : (
        <Choices label="Type" options={ACCOUNT_TYPES} value={form.values.type} onChange={form.set('type')} />
      )}
      <TextField {...chain(0)} label="Name" value={form.values.name} onChangeText={form.set('name')} error={form.errors.name} maxLength={40} />
      {/* Amount and date side by side, as in the Edit account mockup; a card's longer question gets the full width. */}
      <View style={owed ? { gap: theme.space.lg } : { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md }}>
        <View style={owed ? null : { flexGrow: 1, flexBasis: 140 }}>
          <TextField
            {...chain(1)}
            label={owed ? 'How much do you owe today?' : 'Starting balance'}
            value={form.values.amount}
            onChangeText={form.set('amount')}
            error={form.errors.amount ?? form.errors.openingBalance}
            help={owed ? owedHelp : undefined}
            keyboardType={owed ? 'decimal-pad' : 'numbers-and-punctuation'}
            placeholder="₹0"
          />
        </View>
        <View style={owed ? null : { flexGrow: 1, flexBasis: 140 }}>
          <DateField label="Starting from" value={form.values.openingDate} onChange={form.set('openingDate')}
            latest={latestDate} error={form.errors.openingDate} />
        </View>
      </View>
    </>
  );
}

