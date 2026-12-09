// Small date and time helpers. Dates are kept as 'YYYY-MM-DD' text everywhere.
const pad = (n) => String(n).padStart(2, '0');

export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => ymd(new Date());
export const timeStr = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
export const mmss = (seconds) => `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;

// The last n days as Date objects, oldest first, ending today.
export function lastDays(n) {
  return Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (n - 1 - i)); return d; });
}
