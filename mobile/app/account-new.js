import { useQueryClient } from '@tanstack/react-query';

import { ACCOUNTS_KEY, accountsApi } from '../src/api/accounts';
import { AccountFields, accountDetails, checkAccount } from '../src/accounts/AccountForm';
import { AppText, Heading } from '../src/components/AppText';
import { Bottom } from '../src/components/Bottom';
import { Button } from '../src/components/Button';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { useForm } from '../src/auth/useForm';
import { goBack } from '../src/navigation';
import { useSession } from '../src/auth/useSession';
import { todayIn } from '../src/money/dates';

export default function NewAccount() {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const today = todayIn(user?.timeZone);
  const form = useForm({ type: 'savings', name: '', amount: '', openingDate: today }, { check: checkAccount });

  const add = () =>
    form.submit(async (values) => {
      await accountsApi.create(accountDetails(values));
      await queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY });
      goBack('/accounts');
    });

  return (
    <Screen back backTo="/accounts">
      <Heading>Add an account</Heading>
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      <AccountFields onDone={add} form={form} latestDate={today} />
      <AppText color="textMuted">Spendly never asks for card numbers, PINs or bank passwords.</AppText>
      <Bottom>
        <Button label={form.busy ? 'Adding…' : 'Add account'} onPress={add} busy={form.busy} />
      </Bottom>
    </Screen>
  );
}
