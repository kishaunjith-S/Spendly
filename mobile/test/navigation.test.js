// One test on purpose: Expo Router keeps navigation state between tests in a file,
// so the whole journey happens in a single render.
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { api } from '../src/api/client';
import { loggedIn } from './helpers';

const tabButton = (name) => screen.getByRole('button', { name: new RegExp(`^${name}($|,)`) }); // "Add", not "Add expense"

it('opens on Home, visits every tab, and opens Settings from Home', async () => {
  await loggedIn();
  await renderRouter('./app', { initialUrl: '/' });
  expect(screen).toHavePathname('/');

  for (const [tab, path, heading] of [
    ['History', '/history', 'Nothing here yet'],
    ['Budgets', '/budgets', 'Decide what’s enough'],
    ['Insights', '/insights', 'Insights need a little history'],
    ['Add', '/add', 'Add an expense'],
    ['Home', '/', 'Home'],
  ]) {
    await fireEvent.press(tabButton(tab));
    await waitFor(() => expect(screen).toHavePathname(path));
    expect(await screen.findByRole('header', { name: heading })).toBeTruthy(); // some tabs load data first
  }

  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
  await waitFor(() => expect(screen).toHavePathname('/settings'));
  expect(await screen.findByText('Connected to Spendly')).toBeTruthy();
});
