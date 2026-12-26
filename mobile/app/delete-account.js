import { AppText, Heading } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { useFieldChain } from '../src/components/useFieldChain';
import { TextField } from '../src/components/TextField';
import { authApi } from '../src/api/auth';
import { session } from '../src/auth/session';
import { useForm } from '../src/auth/useForm';

export default function DeleteAccount() {
  const form = useForm({ password: '' });
  const remove = () =>
    form.submit(async ({ password }) => {
      await authApi.deleteAccount(password);
      await session.forget(); // the server already ended every login
    });

  const chain = useFieldChain(1, undefined);
  return (
    <Screen edges={[]}>
      <Heading>Delete your account?</Heading>
      <AppText>
        This deletes your Spendly account and everything in it: accounts, expenses, budgets and settings. It can't be undone.
      </AppText>
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      <TextField {...chain(0)} label="Password" value={form.values.password} onChangeText={form.set('password')} error={form.errors.password}
        secure hint="Enter your password to confirm" autoComplete="current-password" textContentType="password" />
      <Button label={form.busy ? 'Deleting…' : 'Delete my account'} onPress={remove} disabled={form.busy} />
    </Screen>
  );
}
