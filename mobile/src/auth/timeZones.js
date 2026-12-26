// The time zones offered in Settings. Spendly is built for India first; the rest cover
// where people from India most often live or travel. The server accepts any real zone.
export const TIME_ZONES = [
  ['Asia/Kolkata', 'India'],
  ['Asia/Dubai', 'UAE'],
  ['Asia/Riyadh', 'Saudi Arabia'],
  ['Asia/Qatar', 'Qatar'],
  ['Asia/Singapore', 'Singapore'],
  ['Asia/Kathmandu', 'Nepal'],
  ['Asia/Dhaka', 'Bangladesh'],
  ['Asia/Colombo', 'Sri Lanka'],
  ['Europe/London', 'UK'],
  ['Europe/Berlin', 'Germany'],
  ['America/New_York', 'US East'],
  ['America/Los_Angeles', 'US West'],
  ['America/Toronto', 'Canada (Toronto)'],
  ['Australia/Sydney', 'Australia (Sydney)'],
].map(([id, place]) => ({ id, label: `${place} (${id})` }));

export function timeZoneLabel(id) {
  return TIME_ZONES.find((zone) => zone.id === id)?.label ?? id;
}
