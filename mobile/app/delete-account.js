import { View } from 'react-native';

import { AppText, Heading } from '../src/components/AppText';
import { Bottom } from '../src/components/Bottom';
import { Button } from '../src/components/Button';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { TextButton } from '../src/components/TextButton';
import { useFieldChain } from '../src/components/useFieldChain';
import { TextField } from '../src/components/TextField';
import { authApi } from '../src/api/auth';
import { session } from '../src/auth/session';
import { useForm } from '../src/auth/useForm';
import { goBack } from '../src/navigation';
import { useTheme } from '../src/theme/useTheme';

const REMOVED = ['All your accounts and their transactions', 'Your budgets and categories', 'Your name, email and login'];

// As in the mockup: what goes, that it can't be undone, the password, and a red button.
// "Export first" joins this screen when export is built (Phase 8).
export default function DeleteAccount() {
  const theme = useTheme();
  const form = useForm({ password: '' });
  const remove = () =>
    form.submit(async ({ password }) => {
      await authApi.deleteAccount(password);
      await session.forget(); // the server already ended every login
    });

  const chain = useFieldChain(1, undefined);
  return (
    <Screen back backTo="/settings">
      <Heading>Delete your account?</Heading>
      <View style={{ gap: theme.space.xs }}>
        <AppText>This permanently removes:</AppText>
        {REMOVED.map((line) => (
          <AppText key={line} style={{ paddingLeft: theme.space.sm }}>{`•  ${line}`}</AppText>
        ))}
      </View>
      <AppText>You can't undo this.</AppText>
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      <TextField {...chain(0)} label="Enter your password to confirm" value={form.values.password} onChangeText={form.set('password')}
        error={form.errors.password} secure autoComplete="current-password" textContentType="password" />
      <Bottom>
        <Button tone="danger" label={form.busy ? 'Deleting…' : 'Delete my account'} onPress={remove} busy={form.busy}
          disabled={!form.values.password} />
        <TextButton label="Keep my account" onPress={() => goBack('/settings')} />
      </Bottom>
    </Screen>
  );
}
