// Edit a category's name, icon and colour, or archive or restore it (the "Edit category" mockup).
// Its kind never changes, and the two Other categories can't be archived.
import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { CATEGORIES_KEY, categoriesApi, useCategories } from '../../src/api/categories';
import { isOffline, toApiError } from '../../src/api/errors';
import { AppText, Heading } from '../../src/components/AppText';
import { Bottom } from '../../src/components/Bottom';
import { Button } from '../../src/components/Button';
import { Notice } from '../../src/components/Notice';
import { Screen } from '../../src/components/Screen';
import { goBack } from '../../src/navigation';
import { CATEGORY_OFFLINE, CategoryFields, categoryValues } from '../../src/transactions/CategoryForm';

const CHANGED = 'This changed somewhere else. We’ve loaded the latest version.';

export default function EditCategory() {
  const { id } = useLocalSearchParams();
  const queryClient = useQueryClient();
  const categories = useCategories({ includeArchived: true });
  const category = categories.data?.find((c) => c.id === id);
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  // Fill the form when the category arrives, and again after reloading a newer version.
  useEffect(() => {
    if (category) setValues(categoryValues(category));
  }, [category?.id, category?.version]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });

  async function run(action) {
    setErrors({});
    setNotice(null);
    setBusy(true);
    try {
      await action();
      await refresh();
      goBack('/categories');
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === 'conflict') {
        setNotice(CHANGED);
        await refresh();
      } else {
        setErrors(apiError.fieldErrors ?? {});
        setNotice(isOffline(error) ? CATEGORY_OFFLINE : apiError.title);
      }
    } finally {
      setBusy(false);
    }
  }

  const save = () => {
    if (!values.name.trim()) return setErrors({ name: 'Give the category a name.' });
    return run(() => categoriesApi.update(id, { ...values, name: values.name.trim(), version: category.version }));
  };

  if (!values || !category) {
    return (
      <Screen back backTo="/categories">
        {categories.error ? <Notice tone="alert" title={toApiError(categories.error).title} />
          : <AppText color="textMuted">{categories.data ? 'This category isn’t here any more.' : 'Loading…'}</AppText>}
      </Screen>
    );
  }

  let ending = (
    <>
      <Button tone="quiet" label="Archive category" onPress={() => { run(() => categoriesApi.archive(id)); }} disabled={busy} />
      <AppText color="textMuted" style={{ textAlign: 'center' }}>Past expenses keep this category.</AppText>
    </>
  );
  if (category.fallback) {
    ending = <AppText color="textMuted" style={{ textAlign: 'center' }}>Quick add always needs an Other category. You can rename it.</AppText>;
  } else if (category.archived) {
    ending = <Button tone="quiet" label="Restore category" onPress={() => { run(() => categoriesApi.restore(id)); }} disabled={busy} />;
  }

  return (
    <Screen back backTo="/categories">
      <Heading>Edit category</Heading>
      {notice ? <Notice tone="alert" title={notice} /> : null}
      <CategoryFields values={values} onChange={setValues} errors={errors} />
      <Bottom>
        <Button label="Save changes" onPress={() => { save(); }} busy={busy} />
        {ending}
      </Bottom>
    </Screen>
  );
}
