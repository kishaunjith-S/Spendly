import { router } from 'expo-router';
import { useState } from 'react';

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
import { useSession } from '../src/auth/useSession';

export default function ConfirmEmail() {
  const { user } = useSession();
  const form = useForm({ code: '' });
  const [resent, setResent] = useState(null);

  const confirm = () =>
    form.submit(async ({ code }) => {
      await authApi.confirmEmail(code.trim());
      session.setUser({ ...session.getState().user, emailVerified: true });
      router.back();
    });

  const resend = async () => {
    try {
      await authApi.requestEmailCode();
      setResent({ title: 'New code sent. Use the latest one.' });
    } catch (error) {
      setResent({ tone: 'alert', title: error?.title ?? 'Something went wrong', detail: error?.detail });
    }
  };

  const chain = useFieldChain(1, confirm);
  return (
    <Screen back>
      <Heading>Confirm your email</Heading>
      <AppText color="textMuted">
        We sent a 6-digit code to {user?.email ?? 'your email'}. It lasts 15 minutes. Confirming means you can reset your password if you forget it.
      </AppText>
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      {resent ? <Notice {...resent} /> : null}
      <TextField {...chain(0)} label="Code" value={form.values.code} onChangeText={form.set('code')} error={form.errors.code}
        keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} />
      <Bottom>
        <Button label={form.busy ? 'Confirming…' : 'Confirm'} onPress={confirm} busy={form.busy} />
        <Button tone="quiet" label="Send a new code" onPress={resend} />
      </Bottom>
    </Screen>
  );
}
