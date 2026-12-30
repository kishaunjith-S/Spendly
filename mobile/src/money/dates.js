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

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** The phone's own time zone. A transaction's date follows the phone, so travel never moves old spending. */
export function deviceTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
}

/** The day before a 'YYYY-MM-DD' date. */
function dayBefore(isoDate) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/** History's day headers: 'Today', 'Yesterday', 'Fri 27 Nov', or 'Thu 27 Nov 2025' in another year. */
export function dayLabel(isoDate, today) {
  if (isoDate === today) return 'Today';
  if (isoDate === dayBefore(today)) return 'Yesterday';
  const [year, month, day] = isoDate.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  const label = `${weekday} ${day} ${MONTHS[month - 1]}`;
  return year === Number(today.slice(0, 4)) ? label : `${label} ${year}`;
}
