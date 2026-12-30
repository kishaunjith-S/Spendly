import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { AppText, Heading } from '../../src/components/AppText';
import { Bottom } from '../../src/components/Bottom';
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
    <Screen back backTo="/welcome">
      <Heading>Welcome back</Heading>
      {reset ? <Notice title="Password changed. Log in with your new password." /> : null}
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      <TextField {...chain(0)} label="Email" value={form.values.email} onChangeText={form.set('email')} error={form.errors.email}
        autoComplete="email" keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" />
      <TextField {...chain(1)} label="Password" value={form.values.password} onChangeText={form.set('password')} error={form.errors.password}
        secure autoComplete="current-password" textContentType="password" />
      <TextButton align="start" label="Forgot your password?" onPress={() => router.push('/forgot-password')} />
      <Bottom>
        <Button label={form.busy ? 'Logging in…' : 'Log in'} onPress={logIn} busy={form.busy} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 6 }}>
          <AppText color="textMuted">New to Spendly?</AppText>
          <TextButton label="Create an account" onPress={() => router.replace('/register')} />
        </View>
      </Bottom>
    </Screen>
  );
}
