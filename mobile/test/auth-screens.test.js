import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as SecureStore from 'expo-secure-store';

import { REFRESH_KEY } from '../src/auth/session';
import http from './mockHttp';

const PROFILE = { id: 'u1', name: 'Meera', email: 'meera@example.test', timeZone: 'Asia/Kolkata', emailVerified: false };
const LOGIN = { accessToken: 'a', refreshToken: 'r', expiresIn: 900, user: PROFILE };

async function type(label, text) {
  await fireEvent.changeText(screen.getByLabelText(label), text);
}

it('someone who is logged out sees Welcome', async () => {
  await renderRouter('./app', { initialUrl: '/' });
  expect(await screen.findByRole('header', { name: 'Know your money. Own your spending.' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Create account' })).toBeTruthy();
});

it('logging in opens Home and keeps the login', async () => {
  http.post.mockResolvedValue({ data: LOGIN });
  http.get.mockImplementation(async (url) => (url === '/api/v1/accounts'
    ? { data: { accounts: [], total: '0.00', cardDues: '0.00' } } : { data: PROFILE }));
  await renderRouter('./app', { initialUrl: '/login' });

  await type('Email', 'meera@example.test');
  await type('Password', 'lighthouse-fern-42');
  await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));

  await waitFor(() => expect(screen).toHavePathname('/'));
  expect(http.post).toHaveBeenCalledWith('/api/v1/auth/login', { email: 'meera@example.test', password: 'lighthouse-fern-42' });
  expect(await SecureStore.getItemAsync(REFRESH_KEY)).toBe('r');
});

it('wrong details never say which part was wrong', async () => {
  http.post.mockRejectedValue({ kind: 'problem', status: 401, code: 'invalid_login', title: 'Wrong email or password', detail: 'Check both and try again.', fieldErrors: {} });
  await renderRouter('./app', { initialUrl: '/login' });

  await type('Email', 'meera@example.test');
  await type('Password', 'nope-nope-nope');
  await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));

  expect(await screen.findByText('Wrong email or password')).toBeTruthy();
  expect(screen).toHavePathname('/login');
});

it('creating an account shows each field problem beside its field', async () => {
  http.post.mockRejectedValue({
    kind: 'problem', status: 400, code: 'validation', title: 'Some fields need attention', detail: '',
    fieldErrors: { password: 'This password is too common. Try a few unrelated words.' },
  });
  await renderRouter('./app', { initialUrl: '/register' });

  await type('Name', 'Meera');
  await type('Email', 'meera@example.test');
  await type('Password', 'password123');
  await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));

  expect(await screen.findByText('This password is too common. Try a few unrelated words.')).toBeTruthy();
});

it('a taken email is explained under the email field', async () => {
  http.post.mockRejectedValue({ kind: 'problem', status: 409, code: 'email_taken', title: 'This email already has an account', detail: 'Log in instead, or reset your password if you have forgotten it.', fieldErrors: {} });
  await renderRouter('./app', { initialUrl: '/register' });

  await type('Name', 'Meera');
  await type('Email', 'meera@example.test');
  await type('Password', 'lighthouse-fern-42');
  await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));

  expect(await screen.findByText('This email already has an account')).toBeTruthy();
});

it('the form checks the basics before sending', async () => {
  await renderRouter('./app', { initialUrl: '/register' });
  await type('Name', '');
  await type('Email', 'not-an-email');
  await type('Password', 'short');
  await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));

  expect(screen.getByText('Enter your name')).toBeTruthy();
  expect(screen.getByText('Enter an email such as name@example.com')).toBeTruthy();
  expect(screen.getByText('Use at least 8 characters')).toBeTruthy();
  expect(http.post).not.toHaveBeenCalled();
});

it('a forgotten password is reset with the emailed code', async () => {
  http.post.mockResolvedValue({ status: 202 });
  await renderRouter('./app', { initialUrl: '/forgot-password' });

  await type('Email', 'meera@example.test');
  await fireEvent.press(screen.getByRole('button', { name: 'Send code' }));
  await waitFor(() => expect(screen).toHavePathname('/reset-password'));
  expect(screen.getByText(/If an account exists for meera@example.test/)).toBeTruthy();

  await type('Code', '123456');
  await type('New password', 'harbour-maple-77');
  await fireEvent.press(screen.getByRole('button', { name: 'Save and log in' }));

  await waitFor(() => expect(screen).toHavePathname('/login'));
  expect(http.post).toHaveBeenLastCalledWith('/api/v1/auth/password-reset/confirm',
    { email: 'meera@example.test', code: '123456', newPassword: 'harbour-maple-77' });
  expect(screen.getByText('Password changed. Log in with your new password.')).toBeTruthy();
});

it('the keyboard key on the last box creates the account, and taps work with the keyboard open', async () => {
  http.post.mockResolvedValue({ data: LOGIN });
  http.get.mockResolvedValue({ data: PROFILE });
  await renderRouter('./app', { initialUrl: '/register' });

  expect(screen.getByLabelText('Name').props.returnKeyType).toBe('next');
  await type('Name', 'Meera');
  await type('Email', 'meera@example.test');
  await type('Password', 'lighthouse-fern-42');
  expect(screen.getByLabelText('Password').props.returnKeyType).toBe('done');
  await fireEvent(screen.getByLabelText('Password'), 'submitEditing');

  await waitFor(() => expect(http.post).toHaveBeenCalledWith('/api/v1/auth/register',
    { name: 'Meera', email: 'meera@example.test', password: 'lighthouse-fern-42' }));
});

it('pages let taps through while the keyboard is open', async () => {
  await renderRouter('./app', { initialUrl: '/login' });
  const page = screen.getByTestId('page');
  expect(page.props.keyboardShouldPersistTaps).toBe('handled');
});
