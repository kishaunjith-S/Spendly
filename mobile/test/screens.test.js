// Each test renders one screen and stays there; navigation is in navigation.test.js.
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { api } from '../src/api/client';

beforeEach(() => api.get.mockReset());

describe('quick add preview', () => {
  it('shows the typed amount in rupees without saving', async () => {
    await renderRouter('./app', { initialUrl: '/add' });
    for (const key of ['1', '2', '5', '0', '0']) await fireEvent.press(screen.getByRole('button', { name: key }));
    expect(screen.getByLabelText('Amount')).toHaveTextContent('₹12,500');
    await fireEvent.press(screen.getByRole('button', { name: 'Delete last digit' }));
    expect(screen.getByLabelText('Amount')).toHaveTextContent('₹1,250');
    expect(api.get).not.toHaveBeenCalled();
  });

  it('allows at most two digits after the point', async () => {
    await renderRouter('./app', { initialUrl: '/add' });
    for (const key of ['9', 'Point', '5', '0', '7']) await fireEvent.press(screen.getByRole('button', { name: key }));
    expect(screen.getByLabelText('Amount')).toHaveTextContent('₹9.50');
  });
});

describe('connection in Settings', () => {
  it('says connected when the backend is up', async () => {
    api.get.mockResolvedValue({ data: { status: 'UP' } });
    await renderRouter('./app', { initialUrl: '/settings' });
    expect(await screen.findByText('Connected to Spendly')).toBeTruthy();
    expect(api.get).toHaveBeenCalledWith('/api/v1/health');
  });

  it("explains when the server is up but its database isn't", async () => {
    api.get.mockRejectedValue({ kind: 'unexpected', status: 503, title: 'Something went wrong' });
    await renderRouter('./app', { initialUrl: '/settings' });
    expect(await screen.findByText("Spendly's server is up, but its database isn't")).toBeTruthy();
  });

  it('gives a Wi-Fi hint and Try again when nothing answers', async () => {
    api.get.mockRejectedValue({ kind: 'network', status: null, title: "Can't reach Spendly" });
    await renderRouter('./app', { initialUrl: '/settings' });
    expect(await screen.findByText("Can't reach Spendly")).toBeTruthy();
    expect(screen.getByText(/same Wi-Fi/)).toBeTruthy();

    api.get.mockResolvedValue({ data: { status: 'UP' } });
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Connected to Spendly')).toBeTruthy();
    expect(api.get).toHaveBeenCalledTimes(2);
  });
});
