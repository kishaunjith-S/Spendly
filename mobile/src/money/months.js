// Months travel as 'YYYY-MM' text, like the server's YearMonth. Home picks one; dates inside it are
// the entries' local dates (money rules: reports use the local date).

const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
  'November', 'December'];
const pad = (n) => String(n).padStart(2, '0');

/** '2026-12-31' becomes '2026-12'. */
export const monthOf = (isoDate) => isoDate.slice(0, 7);

/** The month n months after (or before, when n is negative) this one. */
export function shiftMonth(month, n) {
  const [year, m] = month.split('-').map(Number);
  const index = year * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** The month's first and last days, as 'YYYY-MM-DD'. */
export function monthRange(month) {
  const [year, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${pad(last)}` };
}

/** '2026-12' becomes 'December 2026'. */
export function monthLabel(month) {
  const [year, m] = month.split('-');
  return `${NAMES[Number(m) - 1]} ${year}`;
}
