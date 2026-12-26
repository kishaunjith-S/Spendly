import { Heading, AppText } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Notice } from '../../src/components/Notice';
import { Screen } from '../../src/components/Screen';
import { useFieldChain } from '../../src/components/useFieldChain';
import { TextField } from '../../src/components/TextField';
import { authApi } from '../../src/api/auth';
import { session } from '../../src/auth/session';
import { useForm } from '../../src/auth/useForm';

export default function Register() {
  const form = useForm({ name: '', email: '', password: '' }, { fieldFor: { email_taken: 'email' } });
  const create = () =>
    form.submit(async ({ name, email, password }) => {
      // Signing in swaps the screens: the router's guard opens Starting balances.
      await session.signIn(await authApi.register(name.trim(), email.trim(), password), { isNew: true });
    });

  const chain = useFieldChain(3, create);
  return (
    <Screen edges={[]}>
      <Heading>Create your account</Heading>
      <AppText color="textMuted">Three fields: no phone number and no bank details.</AppText>
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      <TextField {...chain(0)} label="Name" value={form.values.name} onChangeText={form.set('name')} error={form.errors.name}
        autoComplete="name" textContentType="name" />
      <TextField {...chain(1)} label="Email" value={form.values.email} onChangeText={form.set('email')} error={form.errors.email}
        autoComplete="email" keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" />
      <TextField {...chain(2)} label="Password" value={form.values.password} onChangeText={form.set('password')} error={form.errors.password}
        secure hint="At least 8 characters. A few unrelated words work well." autoComplete="new-password" textContentType="newPassword" />
      <Button label={form.busy ? 'Creating…' : 'Create account'} onPress={create} disabled={form.busy} />
    </Screen>
  );
}
