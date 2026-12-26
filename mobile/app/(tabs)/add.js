// A preview of quick add: the keypad works, but nothing is saved until Phase 6.
import { formatRupees } from '@spendly/design';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Heading } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';
import { useTheme } from '../../src/theme/useTheme';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'delete'];
const MAX_WHOLE_DIGITS = 9;

/** Adds one key to the amount text, keeping it a valid amount such as "250.50". */
export function pressKey(amount, key) {
  if (key === 'delete') return amount.slice(0, -1);
  if (key === '.') return amount.includes('.') ? amount : `${amount || '0'}.`;
  const [whole, decimals] = amount.split('.');
  if (decimals !== undefined) return decimals.length >= 2 ? amount : amount + key;
  if (whole === '0') return key;
  return whole.length >= MAX_WHOLE_DIGITS ? amount : amount + key;
}

/** Shows the amount exactly as typed, with Indian grouping: "12500.5" becomes ₹12,500.5 */
function display(amount) {
  const [whole, decimals] = (amount || '0').split('.');
  return `${formatRupees(whole)}${decimals === undefined ? '' : `.${decimals}`}`;
}

export default function Add() {
  const theme = useTheme();
  const [amount, setAmount] = useState('');

  return (
    <Screen>
      <Heading>Add an expense</Heading>
      <AppText color="textMuted">Preview: the keypad works, but saving arrives with transactions.</AppText>
      <AppText variant="entry" accessibilityLabel="Amount" style={{ textAlign: 'center' }} adjustsFontSizeToFit numberOfLines={1}>
        {display(amount)}
      </AppText>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {KEYS.map((key) => {
            const label = key === 'delete' ? 'Delete last digit' : key === '.' ? 'Point' : key;
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => setAmount((current) => pressKey(current, key))}
                style={({ pressed }) => ({ width: '33.33%', minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.md, opacity: pressed ? 0.6 : 1 })}
              >
                <AppText variant="title">{key === 'delete' ? '⌫' : key}</AppText>
              </Pressable>
            );
          })}
        </View>
      </Card>
    </Screen>
  );
}
