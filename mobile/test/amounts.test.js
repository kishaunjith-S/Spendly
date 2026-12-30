import { amountForField, cleanTyped, readAmount, showTyped } from '../src/money/amountInput';
import { formatDate, todayIn } from '../src/money/dates';

describe('reading a typed amount', () => {
  it.each([
    ['18500', '18500.00'],
    ['18,500', '18500.00'],
    ['₹ 1,25,000.5', '125000.50'],
    ['0.10', '0.10'],
    ['  2450 ', '2450.00'],
    ['007', '7.00'],
    ['99999999999999999.99', '99999999999999999.99'],
  ])('%s is %s', (typed, amount) => {
    expect(readAmount(typed)).toEqual({ amount });
  });

  it('an empty box means nothing was entered', () => {
    expect(readAmount('')).toEqual({ amount: null });
    expect(readAmount(' ₹ ')).toEqual({ amount: null });
  });

  it.each(['12.345', 'abc', '1.2.3', '1e5', '-', '100000000000000000'])('%s is refused', (typed) => {
    expect(readAmount(typed).error).toBe('Enter an amount such as 1,250.50');
  });

  it('a minus is allowed only where asked, such as an overdrawn account', () => {
    expect(readAmount('-500').error).toBeDefined();
    expect(readAmount('-500', { allowMinus: true })).toEqual({ amount: '-500.00' });
    expect(readAmount('-0', { allowMinus: true })).toEqual({ amount: '0.00' });
  });

  it('money owed on a card is stored as negative', () => {
    expect(readAmount('6,000', { owed: true })).toEqual({ amount: '-6000.00' });
    expect(readAmount('0', { owed: true })).toEqual({ amount: '0.00' });
  });
});

describe('showing a stored amount in a box', () => {
  it('drops .00 and keeps paise', () => {
    expect(amountForField('18500.00')).toBe('18500');
    expect(amountForField('18500.50')).toBe('18500.50');
    expect(amountForField('-250.00')).toBe('-250');
  });

  it('shows what is owed on a card without the minus', () => {
    expect(amountForField('-6000.00', { owed: true })).toBe('6000');
  });
});

describe('dates', () => {
  it('today follows the person’s time zone', () => {
    const lateInIndia = new Date('2026-12-26T19:00:00Z'); // 00:30 on the 27th in India
    expect(todayIn('Asia/Kolkata', lateInIndia)).toBe('2026-12-27');
    expect(todayIn('Europe/London', lateInIndia)).toBe('2026-12-26');
  });

  it('formats a date the way people in India write it', () => {
    expect(formatDate('2026-12-01')).toBe('1 Dec 2026');
  });
});

describe('typing an amount in the Add screen', () => {
  it.each([
    ['1250', '1250'],
    ['₹1,250.5', '1250.5'],
    ['12.345', '12.34'],
    ['1.2.3', '1.23'],
    ['00012', '12'],
    ['0.5', '0.5'],
    ['.', '0.'],
    ['abc', ''],
  ])('%s keeps %s', (typed, kept) => {
    expect(cleanTyped(typed)).toBe(kept);
  });

  it('shows it as typed, with Indian grouping', () => {
    expect(showTyped('125000')).toBe('₹1,25,000');
    expect(showTyped('12500.5')).toBe('₹12,500.5');
    expect(showTyped('7.')).toBe('₹7.');
    expect(showTyped('')).toBe('');
  });
});
