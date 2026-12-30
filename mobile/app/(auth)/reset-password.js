import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { AppText, Heading } from '../../src/components/AppText';
import { Bottom } from '../../src/components/Bottom';
import { Button } from '../../src/components/Button';
import { Icon } from '../../src/components/Icon';
import { Notice } from '../../src/components/Notice';
import { Screen } from '../../src/components/Screen';
import { TextButton } from '../../src/components/TextButton';
import { useFieldChain } from '../../src/components/useFieldChain';
import { TextField } from '../../src/components/TextField';
import { authApi } from '../../src/api/auth';
import { useForm } from '../../src/auth/useForm';
import { useTheme } from '../../src/theme/useTheme';

export default function ResetPassword() {
  const theme = useTheme();
  const { email = '' } = useLocalSearchParams();
  const form = useForm({ code: '', newPassword: '' });
  const reset = () =>
    form.submit(async ({ code, newPassword }) => {
      await authApi.confirmReset(email, code.trim(), newPassword);
      router.replace({ pathname: '/login', params: { reset: '1' } });
    });

  const chain = useFieldChain(2, reset);
  return (
    <Screen back backTo="/forgot-password">
      <View style={{ width: 64, height: 64, borderRadius: theme.radius.lg, backgroundColor: theme.colors.surface,
        alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="mail" color={theme.colors.text} size={32} />
      </View>
      <Heading>Check your email</Heading>
      {/* The same words whether or not the account exists. */}
      <AppText color="textMuted">If an account exists for {email}, we've sent a 6-digit code. It lasts 15 minutes.</AppText>
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      <TextField {...chain(0)} label="Code" value={form.values.code} onChangeText={form.set('code')} error={form.errors.code}
        keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} />
      <TextField {...chain(1)} label="New password" value={form.values.newPassword} onChangeText={form.set('newPassword')}
        error={form.errors.newPassword} help="At least 8 characters." secure autoComplete="new-password" textContentType="newPassword" />
      <Bottom>
        <Button label={form.busy ? 'Saving…' : 'Save and log in'} onPress={reset} busy={form.busy} />
        <Button tone="quiet" label="Send a new code" onPress={() => authApi.requestReset(email).catch(() => {})} />
      </Bottom>
    </Screen>
  );
}
