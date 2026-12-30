import { router } from 'expo-router';

import { AppText, Heading } from '../src/components/AppText';
import { Bottom } from '../src/components/Bottom';
import { Button } from '../src/components/Button';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { useFieldChain } from '../src/components/useFieldChain';
import { TextField } from '../src/components/TextField';
import { authApi } from '../src/api/auth';
import { session } from '../src/auth/session';
import { useForm } from '../src/auth/useForm';

export default function ChangePassword() {
  const form = useForm({ currentPassword: '', newPassword: '' });
  const change = () =>
    form.submit(async ({ currentPassword, newPassword }) => {
      // The server ends every login and hands this phone new tokens, so it stays logged in.
      await session.replaceTokens(await authApi.changePassword(currentPassword, newPassword));
      router.dismissTo({ pathname: '/settings', params: { changed: '1' } });
    });

  const chain = useFieldChain(2, change);
  return (
    <Screen back backTo="/settings">
      <Heading>Change password</Heading>
      <AppText color="textMuted">Other phones and browsers will be logged out. This phone stays logged in.</AppText>
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      <TextField {...chain(0)} label="Current password" value={form.values.currentPassword} onChangeText={form.set('currentPassword')}
        error={form.errors.currentPassword} secure autoComplete="current-password" textContentType="password" />
      <TextField {...chain(1)} label="New password" value={form.values.newPassword} onChangeText={form.set('newPassword')}
        error={form.errors.newPassword} secure help="At least 8 characters. A few unrelated words work well."
        autoComplete="new-password" textContentType="newPassword" />
      <Bottom>
        <Button label={form.busy ? 'Changing…' : 'Change password'} onPress={change} busy={form.busy} />
      </Bottom>
    </Screen>
  );
}
