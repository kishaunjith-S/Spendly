// "Fix this expense" (states.html): says what the server refused, with the amount and category
// ready to change. Save sends it again; Delete takes it back.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useCategories } from '../api/categories';
import { useSession } from '../auth/useSession';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Sheet } from '../components/Sheet';
import { TextField } from '../components/TextField';
import { amountForField, readAmount } from '../money/amountInput';
import { categoryOptions } from '../transactions/QuickDetails';
import { PickerField } from '../transactions/PickerField';
import { useTheme } from '../theme/useTheme';
import { offline } from './useOffline';

const NEED_AMOUNT = 'Enter an amount above zero.';

/** pending: one entry from pendingEntries, or null when the sheet is closed. */
export function FixSheet({ id, pending, onClose }) {
  const theme = useTheme();
  const { userId } = useSession();
  const categories = useCategories({ includeArchived: true });
  const entry = pending?.entry;
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!entry) return;
    setAmount(amountForField(entry.amount));
    setCategoryId(entry.categoryId);
    setError(null);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!entry) return null;
  const kind = entry.type === 'income' ? 'income' : 'expense';
  const problem = pending.problem ?? {};
  const message = Object.values(problem.fieldErrors ?? {})[0] ?? problem.title ?? 'Spendly couldn’t save this.';

  const save = async () => {
    const { amount: value } = readAmount(amount);
    if (!value || value === '0.00') return setError(NEED_AMOUNT);
    await offline.change(userId, id, { amount: value, categoryId });
    onClose();
  };
  const remove = async () => {
    await offline.undo(userId, id);
    onClose();
  };

  return (
    <Sheet visible title={kind === 'income' ? 'Fix this income' : 'Fix this expense'} onClose={onClose}>
      <View style={{ gap: theme.space.lg }}>
        <AppText>{message}</AppText>
        <TextField label="Amount" value={amount} keyboardType="decimal-pad" error={error}
          onChangeText={(text) => { setAmount(text); setError(null); }} />
        <View style={{ flexDirection: 'row' }}>
          <PickerField label="Category" options={categoryOptions(categories.data, kind, categoryId)} value={categoryId}
            onChange={setCategoryId} />
        </View>
        <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
          <View style={{ flex: 1 }}><Button tone="danger" label="Delete" onPress={() => { remove(); }} /></View>
          <View style={{ flex: 1 }}><Button label="Save" onPress={() => { save(); }} /></View>
        </View>
        {/* Anything else the server refused, such as the date or notes, is changed on the Edit screen. */}
        <Button tone="quiet" label="Edit all details" onPress={() => { onClose(); router.push(`/transaction/${id}`); }} />
      </View>
    </Sheet>
  );
}
