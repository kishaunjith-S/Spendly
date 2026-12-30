import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import * as SecureStore from 'expo-secure-store';

import { REFRESH_KEY, session } from '../src/auth/session';
import { loggedIn, PROFILE } from './helpers';
import http from './mockHttp';

async function type(label, text) {
  await fireEvent.changeText(screen.getByLabelText(label), text);
}

/** Lets one more POST/PATCH/DELETE answer, keeping the logged-in answers. */
function answer(method, url, result) {
  const before = http[method].getMockImplementation();
  http[method].mockImplementation(async (u, ...rest) => {
    if (u === url) return typeof result === 'function' ? result(...rest) : result;
    return before(u, ...rest);
  });
}

describe('confirming the email', () => {
  it('Home asks to confirm an unconfirmed email, and the code confirms it', async () => {
    await loggedIn({ ...PROFILE, emailVerified: false });
    answer('post', '/api/v1/me/email-verification/confirm', { status: 204 });
    await renderRouter('./app', { initialUrl: '/' });

    await fireEvent.press(await screen.findByRole('button', { name: 'Enter the code' }));
    await waitFor(() => expect(screen).toHavePathname('/confirm-email'));
    expect(screen.getByText(/meera@example.test/)).toBeTruthy();

    await type('Code', '654321');
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(http.post).toHaveBeenCalledWith('/api/v1/me/email-verification/confirm', { code: '654321' });
    expect(screen.queryByRole('button', { name: 'Enter the code' })).toBeNull();
  });

  it('a confirmed email shows no banner', async () => {
    await loggedIn();
    await renderRouter('./app', { initialUrl: '/' });
    await screen.findByRole('header', { name: 'Home' });
    expect(screen.queryByRole('button', { name: 'Enter the code' })).toBeNull();
  });

  it('a wrong code says so and stays on the screen', async () => {
    await loggedIn({ ...PROFILE, emailVerified: false });
    answer('post', '/api/v1/me/email-verification/confirm', () => {
      throw { kind: 'problem', status: 400, code: 'invalid_code', title: "That code didn't work", detail: 'Check the latest email, or ask for a new code.', fieldErrors: {} };
    });
    await renderRouter('./app', { initialUrl: '/confirm-email' });

    await type('Code', '111111');
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));

    expect(await screen.findByText("That code didn't work")).toBeTruthy();
    expect(screen).toHavePathname('/confirm-email');
  });

  it('a new code can be sent', async () => {
    await loggedIn({ ...PROFILE, emailVerified: false });
    answer('post', '/api/v1/me/email-verification/request', { status: 204 });
    await renderRouter('./app', { initialUrl: '/confirm-email' });

    await fireEvent.press(screen.getByRole('button', { name: 'Send a new code' }));
    expect(await screen.findByText('New code sent. Use the latest one.')).toBeTruthy();
  });
});

describe('Settings', () => {
  it('shows who is logged in', async () => {
    await loggedIn();
    await renderRouter('./app', { initialUrl: '/settings' });
    expect(await screen.findByText('Meera')).toBeTruthy();
    expect(screen.getByText('meera@example.test')).toBeTruthy();
    expect(screen.getByText('India (Asia/Kolkata)')).toBeTruthy();
  });

  it('the name and time zone can change', async () => {
    await loggedIn();
    answer('patch', '/api/v1/me', (body) => ({ data: { ...PROFILE, ...body } }));
    await renderRouter('./app', { initialUrl: '/settings' });

    await fireEvent.press(await screen.findByRole('button', { name: /Edit profile/ }));
    await waitFor(() => expect(screen).toHavePathname('/edit-profile'));
    await type('Name', 'Meera K');
    await fireEvent.press(screen.getByRole('radio', { name: 'UAE (Asia/Dubai)' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen).toHavePathname('/settings'));
    expect(http.patch).toHaveBeenCalledWith('/api/v1/me', { name: 'Meera K', timeZone: 'Asia/Dubai' });
    expect(screen.getByText('Meera K')).toBeTruthy();
  });

  it('changing the password keeps this phone logged in', async () => {
    await loggedIn();
    answer('post', '/api/v1/me/password', { data: { accessToken: 'a9', refreshToken: 'r9', expiresIn: 900 } });
    await renderRouter('./app', { initialUrl: '/change-password' });

    await type('Current password', 'lighthouse-fern-42');
    await type('New password', 'harbour-maple-77');
    await fireEvent.press(screen.getByRole('button', { name: 'Change password' }));

    await waitFor(() => expect(screen).toHavePathname('/settings'));
    expect(http.post).toHaveBeenCalledWith('/api/v1/me/password', { currentPassword: 'lighthouse-fern-42', newPassword: 'harbour-maple-77' });
    expect(await SecureStore.getItemAsync(REFRESH_KEY)).toBe('r9');
    expect(screen.getByText('Password changed. Other phones and browsers are logged out.')).toBeTruthy();
  });

  it('a wrong current password is shown beside that field', async () => {
    await loggedIn();
    answer('post', '/api/v1/me/password', () => {
      throw { kind: 'problem', status: 400, code: 'validation', title: 'Some fields need attention', fieldErrors: { currentPassword: "That isn't your current password." } };
    });
    await renderRouter('./app', { initialUrl: '/change-password' });

    await type('Current password', 'not-it-at-all');
    await type('New password', 'harbour-maple-77');
    await fireEvent.press(screen.getByRole('button', { name: 'Change password' }));

    expect(await screen.findByText("That isn't your current password.")).toBeTruthy();
  });

  it('logging out returns to Welcome', async () => {
    await loggedIn();
    answer('post', '/api/v1/auth/logout', { status: 204 });
    await renderRouter('./app', { initialUrl: '/settings' });

    await fireEvent.press(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('header', { name: 'Know your money. Own your spending.' })).toBeTruthy();
    expect(session.getState().status).toBe('signedOut');
  });

  it('deleting the account needs the password, then returns to Welcome', async () => {
    await loggedIn();
    answer('delete', '/api/v1/me', { status: 204 });
    await renderRouter('./app', { initialUrl: '/settings' });

    await fireEvent.press(await screen.findByRole('button', { name: 'Delete my account' }));
    await waitFor(() => expect(screen).toHavePathname('/delete-account'));
    expect(screen.getByText(/can't undo this/)).toBeTruthy();
    // Settings stays mounted underneath with its own "Delete my account" link, so press the newest one.
    expect(screen.getAllByRole('button', { name: 'Delete my account' }).at(-1)).toBeDisabled();

    await type('Enter your password to confirm', 'lighthouse-fern-42');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Delete my account' }).at(-1));

    expect(await screen.findByRole('header', { name: 'Know your money. Own your spending.' })).toBeTruthy();
    expect(http.delete).toHaveBeenCalledWith('/api/v1/me', { data: { password: 'lighthouse-fern-42' } });
    expect(await SecureStore.getItemAsync(REFRESH_KEY)).toBeNull();
  });
});
