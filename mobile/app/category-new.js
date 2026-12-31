// Add a category of the kind the list was showing, with a name, icon and colour.
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { CATEGORIES_KEY, categoriesApi } from '../src/api/categories';
import { isOffline, toApiError } from '../src/api/errors';
import { Heading } from '../src/components/AppText';
import { Bottom } from '../src/components/Bottom';
import { Button } from '../src/components/Button';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { goBack } from '../src/navigation';
import { CATEGORY_OFFLINE, CategoryFields, categoryValues } from '../src/transactions/CategoryForm';

export default function NewCategory() {
  const { kind } = useLocalSearchParams();
  const queryClient = useQueryClient();
  const [values, setValues] = useState(categoryValues(null));
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!values.name.trim()) return setErrors({ name: 'Give the category a name.' });
    setErrors({});
    setNotice(null);
    setBusy(true);
    try {
      await categoriesApi.create({ kind: kind === 'income' ? 'income' : 'expense', ...values, name: values.name.trim() });
      await queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
      goBack('/categories');
    } catch (error) {
      const apiError = toApiError(error);
      setErrors(apiError.fieldErrors ?? {});
      setNotice(isOffline(error) ? CATEGORY_OFFLINE : apiError.title);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen back backTo="/categories">
      <Heading>Add a category</Heading>
      {notice ? <Notice tone="alert" title={notice} /> : null}
      <CategoryFields values={values} onChange={setValues} errors={errors} />
      <Bottom>
        <Button label="Add category" onPress={() => { save(); }} busy={busy} />
      </Bottom>
    </Screen>
  );
}
