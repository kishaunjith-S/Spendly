// Budget arithmetic (Phase 1, section 7). Money is added in paise (BigInt), never as a float; only
// bar widths use ordinary numbers.
import { fromPaise, toPaise } from '../money/paise';
import { monthRange } from '../money/months';

/** Days from today to the month's end, today included. */
export function daysLeft(today) {
  const { to } = monthRange(today.slice(0, 7));
  return Number(to.slice(8)) - Number(today.slice(8)) + 1;
}

/** How much of today's month has passed, 0 to 1, for the marker on the bar. */
export function monthPassed(today) {
  const { to } = monthRange(today.slice(0, 7));
  return Number(today.slice(8)) / Number(to.slice(8));
}

/**
 * A budget against what was spent. today: 'YYYY-MM-DD' when looking at this month (for the daily
 * figure), else null. Returns { left, over, perDay, until }: over instead of left once it's
 * exceeded; perDay is left ÷ days left including today, half up to whole rupees.
 */
export function budgetState(amount, spent, today, month = today?.slice(0, 7)) {
  const difference = toPaise(amount) - toPaise(spent);
  const until = month ? monthRange(month).to : null;
  if (difference < 0n) return { left: null, over: fromPaise(-difference), perDay: null, until };
  let perDay = null;
  if (today) {
    const days = BigInt(daysLeft(today));
    const rupees = (difference + days * 50n) / (days * 100n); // half up: (x + d/2) ÷ d, in whole rupees
    perDay = fromPaise(rupees * 100n);
  }
  return { left: fromPaise(difference), over: null, perDay, until };
}
