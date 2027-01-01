import { formatRupees } from '@spendly/design';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ACCOUNTS_KEY, accountsApi } from '../../src/api/accounts';
import { useAccountWithPending } from '../../src/offline/useOffline';
import { AccountFields, accountDetails, checkAccount } from '../../src/accounts/AccountForm';
import { AppText, Heading } from '../../src/components/AppText';
import { Bottom } from '../../src/components/Bottom';
import { Button } from '../../src/components/Button';
import { Notice } from '../../src/components/Notice';
import { Screen } from '../../src/components/Screen';
import { useForm } from '../../src/auth/useForm';
import { goBack } from '../../src/navigation';
import { useSession } from '../../src/auth/useSession';
import { amountForField } from '../../src/money/amountInput';
import { todayIn } from '../../src/money/dates';

/** Why an account can't be archived yet, in the words of the mockup. */
function archiveReason(account) {
  if (account.defaultCash) return 'Quick add always needs somewhere to record cash, so this account stays. You can rename it.';
  const left = formatRupees(account.balance.replace(/^-/, ''));
  return account.balance.startsWith('-')
    ? `Pay off the ${left} owed first. Archiving hides an account and keeps its history.`
    : `Move the remaining ${left} to another account first. Archiving hides an account and keeps its history.`;
}

function EditForm({ account }) {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [problem, setProblem] = useState(null);
  const form = useForm({
    type: account.type,
    name: account.name,
    amount: amountForField(account.openingBalance, { owed: account.type === 'credit_card' }),
    openingDate: account.openingDate,
  }, { check: checkAccount });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY });

  const save = () =>
    form.submit(async (values) => {
      try {
        await accountsApi.update(account.id, { ...accountDetails(values), version: account.version });
      } catch (error) {
        if (error?.code === 'conflict') refresh(); // fetch the newer copy for the next try
        throw error;
      }
      await refresh();
      goBack('/accounts');
    });

  async function archiveOrRestore() {
    setProblem(null);
    try {
      await (account.archived ? accountsApi.restore(account.id) : accountsApi.archive(account.id));
      await refresh();
      goBack('/accounts');
    } catch (error) {
      setProblem({ title: error?.title ?? 'Something went wrong', detail: error?.detail });
    }
  }

  return (
    <>
      <Heading>{account.name}</Heading>
      <View>
        <AppText color="textMuted">Current balance</AppText>
        <AppText variant="figure" style={{ fontSize: 40, lineHeight: 48, letterSpacing: -1.2 }}>{formatRupees(account.balance)}</AppText>
      </View>
      {form.problem ? <Notice tone="alert" {...form.problem} /> : null}
      {problem ? <Notice tone="alert" {...problem} /> : null}
      <AccountFields onDone={save} form={form} latestDate={todayIn(user?.timeZone)} lockType={account.defaultCash} />
      <Button label={form.busy ? 'Saving…' : 'Save changes'} onPress={save} busy={form.busy} />
      {account.type === 'credit_card' && !account.archived ? (
        <Button tone="quiet" label="Pay card bill" onPress={() => router.push(`/move-money?to=${account.id}&bill=1`)} />
      ) : null}
      <Bottom>
        {account.archived ? (
          <Button tone="quiet" label="Restore account" onPress={archiveOrRestore} />
        ) : (
          <>
            <Button tone="quiet" label="Archive account" onPress={archiveOrRestore} disabled={!account.canArchive} />
            {account.canArchive ? null : (
              <AppText color="textMuted" style={{ textAlign: 'center' }}>{archiveReason(account)}</AppText>
            )}
          </>
        )}
      </Bottom>
    </>
  );
}

export default function EditAccount() {
  const { id } = useLocalSearchParams();
  const { data, error } = useAccountWithPending(id);
  return (
    <Screen back backTo="/accounts">
      {error ? <Notice tone="alert" title={error.title ?? 'Something went wrong'} detail={error.detail} /> : null}
      {data ? <EditForm key={`${data.id}-${data.version}`} account={data} /> : null}
    </Screen>
  );
}
