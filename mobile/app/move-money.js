// Move money between two of your own accounts, or record a card bill payment (the mockups'
// Move money and Pay card bill). Needs a connection; it never counts as spending.
import { formatRupees } from '@spendly/design';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';

import { useAccounts } from '../src/api/accounts';
import { isOffline, toApiError } from '../src/api/errors';
import { afterMoneyChange, reopenedNote, transactionsApi } from '../src/api/transactions';
import { AppText, Heading } from '../src/components/AppText';
import { Bottom } from '../src/components/Bottom';
import { Button } from '../src/components/Button';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { TextField } from '../src/components/TextField';
import { useToast } from '../src/components/Toast';
import { readAmount } from '../src/money/amountInput';
import { deviceTimeZone, todayIn } from '../src/money/dates';
import { newId } from '../src/money/newId';
import { goBack } from '../src/navigation';
import { CARD_BILL_NOTE, defaultAccounts, NOT_SPENDING, SAME_ACCOUNT, TransferFields } from '../src/transactions/TransferForm';

const OFFLINE = 'You’re offline. Moving money needs a connection.';
const NEED_AMOUNT = 'Enter an amount above zero.';

function MoveForm({ accounts, to, bill }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [values, setValues] = useState(() => ({ amount: '', when: new Date(), ...defaultAccounts(accounts, to) }));
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  // A save that got no answer may have worked, so sending the same thing again reuses its ID.
  const unanswered = useRef(null);

  const amount = readAmount(values.amount).amount;
  const valid = amount && !amount.startsWith('-') && amount !== '0.00';
  let button = valid ? `Move ${formatRupees(amount)}` : 'Move money';
  if (bill) button = 'Record payment';

  async function save() {
    if (!valid) return setErrors({ amount: NEED_AMOUNT });
    if (values.fromAccountId === values.toAccountId) return setErrors({ toAccountId: SAME_ACCOUNT });
    setErrors({});
    setNotice(null);
    const zone = deviceTimeZone();
    const fields = { type: 'transfer', amount, fromAccountId: values.fromAccountId, toAccountId: values.toAccountId,
      occurredAt: values.when.toISOString(), localDate: todayIn(zone, values.when), timeZone: zone };
    const key = JSON.stringify([amount, values.fromAccountId, values.toAccountId, values.when.getTime()]);
    const id = unanswered.current?.key === key ? unanswered.current.id : newId();
    setBusy(true);
    try {
      const saved = await transactionsApi.create({ id, ...fields });
      unanswered.current = null;
      await afterMoneyChange(queryClient);
      toast.show({ message: `${bill ? 'Payment recorded' : 'Moved'}${reopenedNote(saved.reopenedAccounts)}` });
      goBack('/accounts');
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.kind === 'network' || apiError.kind === 'timeout') unanswered.current = { key, id };
      setNotice(isOffline(error) ? OFFLINE : apiError.title);
      setErrors(apiError.fieldErrors ?? {});
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {notice ? <Notice tone="alert" title={notice} /> : null}
      <TextField label="Amount" value={values.amount} keyboardType="decimal-pad" error={errors.amount}
        onChangeText={(text) => setValues((v) => ({ ...v, amount: text }))} />
      <TransferFields values={values} onChange={setValues} accounts={accounts} errors={errors} />
      <Bottom>
        <Button label={button} onPress={() => { save(); }} busy={busy} />
        <AppText color="textMuted" style={{ textAlign: 'center' }}>{bill ? CARD_BILL_NOTE : NOT_SPENDING}</AppText>
      </Bottom>
    </>
  );
}

export default function MoveMoney() {
  const { to, bill } = useLocalSearchParams();
  const { data, error } = useAccounts();
  const isBill = bill === '1';
  const open = data?.accounts.filter((a) => !a.archived);

  let body = <AppText color="textMuted">Loading your accounts…</AppText>;
  if (error) body = <Notice tone="alert" title={toApiError(error).title ?? 'Something went wrong'} />;
  else if (open && open.length < 2) {
    body = (
      <>
        <Notice title="Add another account first." detail="Moving money needs two of your accounts." />
        <Button label="Add account" onPress={() => router.push('/account-new')} />
      </>
    );
  } else if (open) body = <MoveForm accounts={data.accounts} to={to} bill={isBill} />;

  return (
    <Screen back backTo="/accounts">
      <Heading>{isBill ? 'Pay card bill' : 'Move money'}</Heading>
      {body}
    </Screen>
  );
}
