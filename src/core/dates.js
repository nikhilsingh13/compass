// Small date and time helpers. Dates are kept as 'YYYY-MM-DD' text everywhere.
const pad = (n) => String(n).padStart(2, '0');

export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => ymd(new Date());
export const mmss = (seconds) => `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;

// The last n days as Date objects, oldest first, ending today.
export function lastDays(n) {
  return Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (n - 1 - i)); return d; });
}

// '2026-12-04' -> '04-Dec', with the year when it is not this one.
export function shortDate(date) {
  const [y, m, d] = date.split('-'), month = new Date(2000, m - 1, 1).toLocaleDateString('en', { month: 'short' });
  return `${d}-${month}` + (Number(y) === new Date().getFullYear() ? '' : '-' + y);
}
