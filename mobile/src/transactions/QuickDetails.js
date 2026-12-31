// The optional detail of an income or expense (the "Quick add, more detail" mockup), shared by
// quick add's More and the Edit screen.
import { View } from 'react-native';

import { typeIcon, typeLabel } from '../accounts/types';
import { openOfKind } from '../api/categories';
import { TextField } from '../components/TextField';
import { useTheme } from '../theme/useTheme';
import { PAYMENT_METHODS } from './paymentMethods';
import { PickerField } from './PickerField';
import { WhenField } from './WhenField';

export const NOT_SET = 'none';

export function categoryOptions(categories, kind, keep) {
  const shown = openOfKind(categories, kind);
  const kept = (categories ?? []).find((c) => c.id === keep && c.archived);
  return [...shown, ...(kept ? [kept] : [])].map((c) => ({ value: c.id, label: c.name, icon: c.icon }));
}

export function accountOptions(accounts, keep) {
  return (accounts ?? []).filter((a) => !a.archived || a.id === keep)
    .map((a) => ({ value: a.id, label: a.name, note: typeLabel(a.type), icon: typeIcon(a.type) }));
}

/** values: { categoryId, accountId, merchant, description, paymentMethod, when, notes }. */
export function QuickDetails({ kind, values, onChange, categories, accounts, errors = {} }) {
  const theme = useTheme();
  const set = (field) => (value) => onChange({ ...values, [field]: value });
  return (
    <View style={{ gap: theme.space.lg }}>
      <View style={{ flexDirection: 'row', gap: theme.space.md }}>
        <PickerField label="Category" options={categoryOptions(categories, kind, values.categoryId)}
          value={values.categoryId} onChange={set('categoryId')} error={errors.categoryId} />
        <PickerField label="Account" options={accountOptions(accounts, values.accountId)} value={values.accountId}
          onChange={set('accountId')} error={errors.accountId} />
      </View>
      <TextField label="Merchant" value={values.merchant} onChangeText={set('merchant')} maxLength={60}
        error={errors.merchant} />
      <TextField label="Description" value={values.description} onChangeText={set('description')} maxLength={100}
        placeholder="Optional" error={errors.description} />
      <PickerField label="Paid by" value={values.paymentMethod ?? NOT_SET}
        options={[{ value: NOT_SET, label: 'Not set' }, ...PAYMENT_METHODS.map(([value, label]) => ({ value, label }))]}
        onChange={(value) => set('paymentMethod')(value === NOT_SET ? null : value)} error={errors.paymentMethod} />
      <WhenField value={values.when} onChange={set('when')} />
      <TextField label="Notes" value={values.notes} onChangeText={set('notes')} maxLength={500} placeholder="Optional"
        multiline error={errors.notes} />
    </View>
  );
}
