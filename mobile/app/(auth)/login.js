import { router, useLocalSearchParams } from 'expo-router';

import { Heading } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Notice } from '../../src/components/Notice';
import { Screen } from '../../src/components/Screen';
import { TextButton } from '../../src/components/TextButton';
import { useFieldChain } from '../../src/components/useFieldChain';
import { TextField } from '../../src/components/TextField';
import { authApi } from '../../src/api/auth';
import { session } from '../../src/auth/session';
import { useForm } from '../../src/auth/useForm';

export default function Login() {
  const { reset } = useLocalSearchParams();
  const form = useForm({ email: '', password: '' });
  // Only the length check applies to login: an old password may predate today's rules.
  const logIn = () =>
    form.submit(async ({ email, password }) => {
      await session.signIn(await authApi.login(email.trim(), password));
    });

  const chain = useFieldChain(2, logIn);
  return (
    <Screen edges={[]}>
      <Heading>Welcome back</Heading>
      {reset ? <Notice title="Password changed. Log in with your new password." /> : null}
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      <TextField {...chain(0)} label="Email" value={form.values.email} onChangeText={form.set('email')} error={form.errors.email}
        autoComplete="email" keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" />
      <TextField {...chain(1)} label="Password" value={form.values.password} onChangeText={form.set('password')} error={form.errors.password}
        secure autoComplete="current-password" textContentType="password" />
      <Button label={form.busy ? 'Logging in…' : 'Log in'} onPress={logIn} disabled={form.busy} />
      <TextButton label="Forgot password?" onPress={() => router.push('/forgot-password')} />
    </Screen>
  );
}
