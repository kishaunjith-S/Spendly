import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { ACCOUNTS_KEY, accountsApi } from '../src/api/accounts';
import { AppText, Heading } from '../src/components/AppText';
import { Bottom } from '../src/components/Bottom';
import { Button } from '../src/components/Button';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { useFieldChain } from '../src/components/useFieldChain';
import { TextField } from '../src/components/TextField';
import { session } from '../src/auth/session';
import { useSession } from '../src/auth/useSession';
import { readAmount } from '../src/money/amountInput';
import { todayIn } from '../src/money/dates';

export default function StartingBalances() {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [bank, setBank] = useState('');
  const [cash, setCash] = useState('');
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);

  async function start() {
    const bankAmount = readAmount(bank);
    const cashAmount = readAmount(cash);
    const found = {};
    if (bankAmount.error) found.bank = bankAmount.error;
    if (cashAmount.error) found.cash = cashAmount.error;
    setErrors(found);
    setProblem(null);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      const today = todayIn(user?.timeZone);
      if (bankAmount.amount !== null) {
        await accountsApi.create({ name: 'Bank account', type: 'savings', openingBalance: bankAmount.amount, openingDate: today });
      }
      if (cashAmount.amount !== null && cashAmount.amount !== '0.00') {
        const { accounts } = await accountsApi.list();
        const account = accounts.find((a) => a.defaultCash);
        await accountsApi.update(account.id, { name: account.name, type: 'cash', openingBalance: cashAmount.amount,
          openingDate: today, version: account.version });
      }
      await queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY });
      session.finishSetup();
    } catch (error) {
      setProblem({ title: error?.title ?? 'Something went wrong', detail: error?.detail });
    } finally {
      setBusy(false);
    }
  }

  const chain = useFieldChain(2, start);
  return (
    <Screen>
      <Heading>What do you have today?</Heading>
      <AppText color="textMuted">This gives Spendly a starting point. You can change it later.</AppText>
      {problem ? <Notice tone="alert" {...problem} /> : null}
      <TextField {...chain(0)} label="In your bank" value={bank} onChangeText={setBank} error={errors.bank}
        keyboardType="decimal-pad" placeholder="₹0" />
      <TextField {...chain(1)} label="In cash" value={cash} onChangeText={setCash} error={errors.cash}
        keyboardType="decimal-pad" placeholder="₹0" help="A rough figure is fine." />
      <AppText color="textMuted">Have a credit card or another account? Add it any time from Accounts.</AppText>
      <Bottom>
        <Button label={busy ? 'Saving…' : 'Start tracking'} onPress={start} busy={busy} />
        <Button tone="quiet" label="Skip for now" onPress={() => session.finishSetup()} disabled={busy} />
      </Bottom>
    </Screen>
  );
}
