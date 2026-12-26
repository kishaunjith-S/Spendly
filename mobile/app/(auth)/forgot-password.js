import { router } from 'expo-router';

import { AppText, Heading } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Notice } from '../../src/components/Notice';
import { Screen } from '../../src/components/Screen';
import { TextField } from '../../src/components/TextField';
import { authApi } from '../../src/api/auth';
import { useForm } from '../../src/auth/useForm';

export default function ForgotPassword() {
  const form = useForm({ email: '' });
  const send = () =>
    form.submit(async ({ email }) => {
      await authApi.requestReset(email.trim());
      router.push({ pathname: '/reset-password', params: { email: email.trim() } });
    });

  return (
    <Screen edges={[]}>
      <Heading>Reset your password</Heading>
      <AppText color="textMuted">Enter your email. We'll send a 6-digit code to type in here.</AppText>
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      <TextField label="Email" value={form.values.email} onChangeText={form.set('email')} error={form.errors.email}
        autoComplete="email" keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" />
      <Button label={form.busy ? 'Sending…' : 'Send code'} onPress={send} disabled={form.busy} />
    </Screen>
  );
}
