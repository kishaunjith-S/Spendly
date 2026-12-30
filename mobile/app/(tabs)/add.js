// A preview of quick add with the phone's number keyboard. Nothing is saved until Phase 6.
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { TextInput } from 'react-native';

import { AppText, Heading } from '../../src/components/AppText';
import { Screen } from '../../src/components/Screen';
import { cleanTyped, showTyped } from '../../src/money/amountInput';
import { useTheme } from '../../src/theme/useTheme';

export default function Add() {
  const theme = useTheme();
  const [amount, setAmount] = useState('');
  const box = useRef(null);

  // The keyboard opens every time the Add tab is shown, not only the first time.
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => box.current?.focus(), 100);
      return () => clearTimeout(timer);
    }, []),
  );

  return (
    <Screen>
      <Heading>Add an expense</Heading>
      <AppText color="textMuted">Preview: type an amount. Saving arrives with transactions in the next phase.</AppText>
      <TextInput
        ref={box}
        accessibilityLabel="Amount"
        value={showTyped(amount)}
        onChangeText={(text) => setAmount(cleanTyped(text))}
        keyboardType="decimal-pad"
        placeholder="₹0"
        placeholderTextColor={theme.colors.textMuted}
        selectionColor={theme.colors.text}
        style={[theme.text.entry, { color: theme.colors.text, textAlign: 'center', paddingVertical: theme.space.lg, outlineWidth: 0 }]}
      />
    </Screen>
  );
}
