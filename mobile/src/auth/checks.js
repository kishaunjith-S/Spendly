// Quick checks before sending, so obvious mistakes are caught without waiting for the server.
// The server checks everything again.

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function checkFields(values) {
  const errors = {};
  if ('name' in values && !values.name.trim()) errors.name = 'Enter your name';
  if ('email' in values && !EMAIL.test(values.email.trim())) errors.email = 'Enter an email such as name@example.com';
  if ('currentPassword' in values && !values.currentPassword) errors.currentPassword = 'Enter your current password';
  for (const key of ['password', 'newPassword']) {
    if (key in values && values[key].length < 8) errors[key] = 'Use at least 8 characters';
  }
  if ('code' in values && !/^\d{6}$/.test(values.code.trim())) errors.code = 'Enter the 6 digits from the email';
  return errors;
}
