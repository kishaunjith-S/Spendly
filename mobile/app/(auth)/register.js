import { AppText, Heading } from '../../src/components/AppText';
import { Bottom } from '../../src/components/Bottom';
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
    <Screen back backTo="/welcome">
      <Heading>Create your account</Heading>
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      <TextField {...chain(0)} label="Name" value={form.values.name} onChangeText={form.set('name')} error={form.errors.name}
        autoComplete="name" textContentType="name" />
      <TextField {...chain(1)} label="Email" value={form.values.email} onChangeText={form.set('email')} error={form.errors.email}
        help="For logging in and getting back into your account." autoComplete="email" keyboardType="email-address"
        autoCapitalize="none" textContentType="emailAddress" />
      <TextField {...chain(2)} label="Password" value={form.values.password} onChangeText={form.set('password')} error={form.errors.password}
        secure help="At least 8 characters. A few unrelated words work well." autoComplete="new-password" textContentType="newPassword" />
      <Bottom>
        <Button label={form.busy ? 'Creating…' : 'Create account'} onPress={create} busy={form.busy} />
        <AppText variant="small" color="textMuted" style={{ textAlign: 'center' }}>
          Spendly never asks for bank passwords, UPI PINs or card numbers.
        </AppText>
      </Bottom>
    </Screen>
  );
}
