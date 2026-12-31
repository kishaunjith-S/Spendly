import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { quickCategories } from '../src/api/categories';
import { isOffline } from '../src/api/errors';
import { Icon } from '../src/components/Icon';
import { ToastProvider, useToast } from '../src/components/Toast';
import { dayLabel, deviceTimeZone } from '../src/money/dates';
import { newId } from '../src/money/newId';
import { addRupees, fromPaise, toPaise } from '../src/money/paise';

const cat = (id, kind, position, recentUses = 0, archived = false) =>
  ({ id, kind, name: id, icon: 'food', colour: 'blue', position, fallback: false, archived, recentUses, version: 0 });

describe('quickCategories', () => {
  const list = [
    ...Array.from({ length: 10 }, (_, i) => cat(`e${i + 1}`, 'expense', i + 1)),
    cat('rent', 'expense', 11, 9),
    cat('gone', 'expense', 12, 50, true),
    cat('salary', 'income', 1, 99),
  ];

  it('puts the most used first, then keeps the default order, seven at most', () => {
    expect(quickCategories(list, 'expense').map((c) => c.id)).toEqual(['rent', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6']);
  });

  it('leaves out archived categories and the other kind', () => {
    expect(quickCategories(list, 'income').map((c) => c.id)).toEqual(['salary']);
  });
});

describe('dates', () => {
  it('names today, yesterday and older days', () => {
    expect(dayLabel('2026-11-27', '2026-11-27')).toBe('Today');
    expect(dayLabel('2026-11-26', '2026-11-27')).toBe('Yesterday');
    expect(dayLabel('2026-11-27', '2026-12-30')).toBe('Fri 27 Nov');
    expect(dayLabel('2025-11-27', '2026-12-30')).toBe('Thu 27 Nov 2025');
  });

  it('knows the phone’s time zone', () => {
    expect(deviceTimeZone()).toMatch(/\w+/);
  });
});

it('makes a new UUID each time', () => {
  const a = newId();
  expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  expect(newId()).not.toBe(a);
});

it('treats no answer as offline, and an answer as not', () => {
  expect(isOffline({ isAxiosError: true, request: {}, response: undefined })).toBe(true);
  expect(isOffline({ isAxiosError: true, response: { status: 400, data: {}, headers: {} } })).toBe(false);
});

it('shows a toast whose action can be pressed', async () => {
  const onAction = jest.fn();
  function Shower() {
    const toast = useToast();
    return (
      <Pressable onPress={() => toast.show({ message: 'Saved', actionLabel: 'Undo', onAction })}>
        <Text>Show</Text>
      </Pressable>
    );
  }
  await render(<ToastProvider><Shower /></ToastProvider>);

  await fireEvent.press(screen.getByText('Show'));
  expect(screen.getByText('Saved')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));

  expect(onAction).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Saved')).toBeNull();
});

it("draws an unknown icon as the plain one instead of failing", async () => {
  await render(<Icon name="no-such-icon" color="#000" />);
  for (const name of ['fuel', 'bills', 'entertainment', 'health', 'education', 'travel', 'subscriptions',
    'personal-care', 'investments', 'salary', 'freelancing', 'business', 'interest', 'gifts', 'search']) {
    await render(<Icon name={name} color="#000" />);
  }
});

describe('paise', () => {
  it('adds amounts as text without JavaScript numbers', () => {
    expect(addRupees('86300.00', '-2000.00')).toBe('84300.00');
    expect(addRupees('-6000.00', '6000.00')).toBe('0.00');
    expect(addRupees('0.10', '0.20')).toBe('0.30');
    expect(addRupees('-0.50', '0.20')).toBe('-0.30');
    expect(addRupees('9999999999999999.99', '0.01')).toBe('10000000000000000.00');
  });

  it('converts both ways', () => {
    expect(toPaise('1250.50')).toBe(125050n);
    expect(toPaise('-6000.00')).toBe(-600000n);
    expect(fromPaise(-5n)).toBe('-0.05');
    expect(fromPaise(0n)).toBe('0.00');
  });
});
