import { router } from 'expo-router';

import { AppText, Heading } from '../../src/components/AppText';
import { Bottom } from '../../src/components/Bottom';
import { Button } from '../../src/components/Button';
import { Notice } from '../../src/components/Notice';
import { Screen } from '../../src/components/Screen';
import { useFieldChain } from '../../src/components/useFieldChain';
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

  const chain = useFieldChain(1, send);
  return (
    <Screen back backTo="/login">
      <Heading>Reset your password</Heading>
      <AppText color="textMuted">Enter your email. We'll send a 6-digit code to type in here.</AppText>
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      <TextField {...chain(0)} label="Email" value={form.values.email} onChangeText={form.set('email')} error={form.errors.email}
        autoComplete="email" keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" />
      <Bottom>
        <Button label={form.busy ? 'Sending…' : 'Send code'} onPress={send} busy={form.busy} />
      </Bottom>
    </Screen>
  );
}
