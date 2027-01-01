import { formatRupees } from '@spendly/design';
import { Pressable, View } from 'react-native';

import { AppText } from '../components/AppText';
import { Icon } from '../components/Icon';
import { formatDate } from '../money/dates';
import { IconTile } from '../components/ListRow';
import { useTheme } from '../theme/useTheme';

/**
 * One row of History (the mockups' .tx): the category's icon, the merchant or else the category,
 * "Category, Account" underneath, and the amount. Income shows a plus and says "income" to screen
 * readers, so colour is never the only sign. An entry still in the phone's queue says so instead of
 * its category (states.html): "Waiting to sync", or "Needs attention. Tap to fix".
 */
export function TransactionRow({ transaction, category, account, from, to, showDate, onPress }) {
  const theme = useTheme();
  const transfer = transaction.type === 'transfer';
  const categoryName = category?.name ?? 'Category';
  // A transfer is "Savings → Cash": never spending or income, so no sign and no colour.
  const title = transfer ? `${from?.name ?? 'Account'} → ${to?.name ?? 'Account'}` : transaction.merchant || categoryName;
  const kindNote = transfer ? 'Transfer' : [categoryName, account?.name].filter(Boolean).join(', ');
  // Sorted by amount there are no day headers, so each row says its own date.
  const syncNote = { waiting: 'Waiting to sync', attention: 'Needs attention. Tap to fix' }[transaction.sync];
  const note = syncNote ?? (showDate ? `${kindNote}, ${formatDate(transaction.localDate)}` : kindNote);
  const income = transaction.type === 'income';
  const amount = `${income ? '+' : ''}${formatRupees(transaction.amount)}`;
  const spoken = transfer ? [`${from?.name ?? 'Account'} to ${to?.name ?? 'Account'}`, 'transfer',
    showDate ? formatDate(transaction.localDate) : null, amount]
    : [title, note, income ? 'income' : null, amount];
  return (
    <Pressable accessibilityRole="button"
      accessibilityLabel={spoken.filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: theme.space.md,
        paddingVertical: theme.space.sm, opacity: pressed ? 0.6 : 1 })}>
      <IconTile name={transfer ? 'transfer' : category?.icon ?? 'more'} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="strong" numberOfLines={1}>{title}</AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.xs }}>
          {syncNote ? (
            <Icon name={transaction.sync === 'attention' ? 'alert' : 'clock'} size={14}
              color={transaction.sync === 'attention' ? theme.colors.alert : theme.colors.textMuted} />
          ) : null}
          <AppText variant="small" color={transaction.sync === 'attention' ? 'alert' : 'textMuted'} numberOfLines={1}
            style={{ flexShrink: 1 }}>{note}</AppText>
        </View>
      </View>
      <AppText variant="strong" color={income ? 'positive' : 'text'} style={{ fontVariant: ['tabular-nums'] }}>
        {amount}
      </AppText>
    </Pressable>
  );
}
