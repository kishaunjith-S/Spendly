import { useState } from 'react';

import { checkFields } from './checks';

/**
 * Form state for the sign-in screens: values, field errors, a general problem, and submit.
 * Server field errors appear beside their fields; anything else appears as a notice.
 * check(values) returns the errors found before sending; the default suits the sign-in forms.
 */
export function useForm(initial, { fieldFor = {}, check = checkFields } = {}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (key) => (text) => setValues((v) => ({ ...v, [key]: text }));

  async function submit(action) {
    const found = check(values);
    setErrors(found);
    setProblem(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await action(values);
    } catch (error) {
      const field = fieldFor[error?.code];
      if (field) setErrors({ [field]: error.title });
      else if (error?.fieldErrors && Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors);
      else setProblem({ title: error?.title ?? 'Something went wrong', detail: error?.detail });
    } finally {
      setBusy(false);
    }
  }

  return { values, set, errors, problem, busy, submit };
}
