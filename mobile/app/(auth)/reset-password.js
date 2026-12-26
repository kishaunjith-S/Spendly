import { router, useLocalSearchParams } from 'expo-router';

import { AppText, Heading } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Notice } from '../../src/components/Notice';
import { Screen } from '../../src/components/Screen';
import { TextButton } from '../../src/components/TextButton';
import { useFieldChain } from '../../src/components/useFieldChain';
import { TextField } from '../../src/components/TextField';
import { authApi } from '../../src/api/auth';
import { useForm } from '../../src/auth/useForm';

export default function ResetPassword() {
  const { email = '' } = useLocalSearchParams();
  const form = useForm({ code: '', newPassword: '' });
  const reset = () =>
    form.submit(async ({ code, newPassword }) => {
      await authApi.confirmReset(email, code.trim(), newPassword);
      router.replace({ pathname: '/login', params: { reset: '1' } });
    });

  const chain = useFieldChain(2, reset);
  return (
    <Screen edges={[]}>
      <Heading>Check your email</Heading>
      {/* The same words whether or not the account exists. */}
      <AppText color="textMuted">If an account exists for {email}, we've sent a 6-digit code. It lasts 15 minutes.</AppText>
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      <TextField {...chain(0)} label="Code" value={form.values.code} onChangeText={form.set('code')} error={form.errors.code}
        keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} />
      <TextField {...chain(1)} label="New password" value={form.values.newPassword} onChangeText={form.set('newPassword')}
        error={form.errors.newPassword} secure autoComplete="new-password" textContentType="newPassword" />
      <Button label={form.busy ? 'Saving…' : 'Set new password'} onPress={reset} disabled={form.busy} />
      <TextButton label="Send a new code" onPress={() => authApi.requestReset(email).catch(() => {})} />
    </Screen>
  );
}
