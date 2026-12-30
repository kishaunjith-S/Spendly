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
    ['Add', '/add', null], // no heading in the mockup: the amount box shows it's quick add
    ['Home', '/', 'Home'],
  ]) {
    await fireEvent.press(tabButton(tab));
    await waitFor(() => expect(screen).toHavePathname(path));
    if (heading) expect(await screen.findByRole('header', { name: heading })).toBeTruthy(); // some tabs load data first
    else expect(await screen.findByLabelText('Amount')).toBeTruthy();
  }

  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
  await waitFor(() => expect(screen).toHavePathname('/settings'));
  expect(await screen.findByText('Connected to Spendly')).toBeTruthy();
});
