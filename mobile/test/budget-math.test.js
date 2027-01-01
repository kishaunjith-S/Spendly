// Budget arithmetic (Phase 1, section 7), worked out by hand. Money in paise, never a float.
import { budgetState, daysLeft, monthPassed } from '../src/budgets/math';

describe('budgetState', () => {
  it('says what’s left and about how much a day', () => {
    // ₹35,000 − ₹21,480 = ₹13,520 left; 18 Dec to 31 Dec is 14 days including today;
    // 13,520 ÷ 14 = 965.71…, about ₹966 a day (half up to whole rupees).
    expect(budgetState('35000.00', '21480.00', '2026-12-18')).toEqual({ left: '13520.00', over: null,
      perDay: '966.00', until: '2026-12-31' });
  });

  it('rounds half up, and uses today alone on the last day', () => {
    // ₹1,001 ÷ 2 days = 500.50 → ₹501.
    expect(budgetState('2000.00', '999.00', '2026-12-30').perDay).toBe('501.00');
    expect(budgetState('2000.00', '1500.25', '2026-12-31').perDay).toBe('500.00'); // 499.75 → 500
  });

  it('shows the amount over instead, with no daily figure', () => {
    // ₹36,200 − ₹35,000 = ₹1,200 over.
    expect(budgetState('35000.00', '36200.00', '2026-12-27')).toEqual({ left: null, over: '1200.00', perDay: null,
      until: '2026-12-31' });
  });

  it('exactly spent is nothing left, not over', () => {
    expect(budgetState('500.00', '500.00', '2026-12-10')).toEqual({ left: '0.00', over: null, perDay: '0.00',
      until: '2026-12-31' });
  });

  it('has no daily figure for a past month', () => {
    expect(budgetState('35000.00', '21480.00', null).perDay).toBeNull();
  });
});

describe('the month so far', () => {
  it('counts days left including today, and how much of the month has passed', () => {
    expect(daysLeft('2026-12-18')).toBe(14);
    expect(daysLeft('2024-02-29')).toBe(1);
    expect(monthPassed('2026-12-18')).toBeCloseTo(18 / 31);
  });
});
