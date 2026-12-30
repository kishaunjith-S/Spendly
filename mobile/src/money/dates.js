// Dates travel as 'YYYY-MM-DD' text. "Today" depends on the person's time zone, not the phone's.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Today's date in a time zone, as 'YYYY-MM-DD'. */
export function todayIn(timeZone = 'Asia/Kolkata', now = new Date()) {
  // en-CA writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** '2026-12-01' becomes '1 Dec 2026'. */
export function formatDate(isoDate) {
  const [year, month, day] = isoDate.split('-');
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
}

/** A 'YYYY-MM-DD' date as a Date at local midnight, for the date picker. */
export function toPickerDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** The date picker's answer back to 'YYYY-MM-DD', using the phone's calendar day it showed. */
export function fromPickerDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
