// Every sign-in and profile request in one place. Screens call these and get plain data back,
// or an API error with the shape described in errors.js.
import { authedApi } from './authed';
import { publicApi } from './client';

const data = (response) => response.data;

export const authApi = {
  register: (name, email, password) => publicApi.post('/api/v1/auth/register', { name, email, password }).then(data),
  login: (email, password) => publicApi.post('/api/v1/auth/login', { email, password }).then(data),
  requestReset: (email) => publicApi.post('/api/v1/auth/password-reset/request', { email }),
  confirmReset: (email, code, newPassword) =>
    publicApi.post('/api/v1/auth/password-reset/confirm', { email, code, newPassword }),

  me: () => authedApi.get('/api/v1/me').then(data),
  updateProfile: (changes) => authedApi.patch('/api/v1/me', changes).then(data),
  requestEmailCode: () => authedApi.post('/api/v1/me/email-verification/request', {}),
  confirmEmail: (code) => authedApi.post('/api/v1/me/email-verification/confirm', { code }),
  changePassword: (currentPassword, newPassword) =>
    authedApi.post('/api/v1/me/password', { currentPassword, newPassword }).then(data),
  deleteAccount: (password) => authedApi.delete('/api/v1/me', { data: { password } }),
};
