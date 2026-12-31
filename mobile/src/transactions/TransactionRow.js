import { formatRupees } from '@spendly/design';
import { Pressable, View } from 'react-native';

import { AppText } from '../components/AppText';
import { IconTile } from '../components/ListRow';
import { useTheme } from '../theme/useTheme';

/**
 * One row of History (the mockups' .tx): the category's icon, the merchant or else the category,
 * "Category, Account" underneath, and the amount. Income shows a plus and says "income" to screen
 * readers, so colour is never the only sign.
 */
export function TransactionRow({ transaction, category, account, onPress }) {
  const theme = useTheme();
  const categoryName = category?.name ?? 'Category';
  const title = transaction.merchant || categoryName;
  const note = [categoryName, account?.name].filter(Boolean).join(', ');
  const income = transaction.type === 'income';
  const amount = `${income ? '+' : ''}${formatRupees(transaction.amount)}`;
  return (
    <Pressable accessibilityRole="button"
      accessibilityLabel={[title, note, income ? 'income' : null, amount].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => ({ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: theme.space.md,
        paddingVertical: theme.space.sm, opacity: pressed ? 0.6 : 1 })}>
      <IconTile name={category?.icon ?? 'more'} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="strong" numberOfLines={1}>{title}</AppText>
        <AppText variant="small" color="textMuted" numberOfLines={1}>{note}</AppText>
      </View>
      <AppText variant="strong" color={income ? 'positive' : 'text'} style={{ fontVariant: ['tabular-nums'] }}>
        {amount}
      </AppText>
    </Pressable>
  );
}
