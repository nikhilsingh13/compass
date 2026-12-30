// The time budget of one day: what is left between work, sleep and appointments, and how much your open tasks ask for. It only counts; nothing is moved.
import { LENGTH, toMinutes } from './blocks.js';
import { ymd } from './dates.js';

const MIN = 60000, NIGHT = [[0, 6], [22, 24]], SLEEP = 180;      // without a sleep of at least 3 hours in the calendar, the night from 22 to 6 is not free time either

// How long a task takes: its own length, a length in its name ("10 min", "1.5 h"), or the usual half hour.
export function lengthOf(t) {
  if (t.at) return t.minutes || LENGTH;
  const m = /(\d{1,3})\s*(?:min|mins|minutes)\b/i.exec(t.title), h = /(\d{1,2}(?:[.,]\d)?)\s*(?:h|hours?)\b/i.exec(t.title), n = m ? Number(m[1]) : h ? Math.round(Number(h[1].replace(',', '.')) * 60) : 0;
  return n >= 1 && n <= 1440 ? n : LENGTH;
}
// Pairs [from, to] within a and b, sorted, overlaps counted once.
function merged(list, a, b) {
  const out = [];
  list.map(([x, y]) => [Math.max(+x, a), Math.min(+y, b)]).filter(([x, y]) => y > x).sort((p, q) => p[0] - q[0]).forEach(([x, y]) => { const last = out.at(-1); if (last && x <= last[1]) last[1] = Math.max(last[1], y); else out.push([x, y]); });
  return out;
}
const sum = (list) => list.reduce((n, [x, y]) => n + y - x, 0);

// busy: pairs of moments. Returns { free, planned, tasks } in minutes, or null for a day that is over. Today counts from now.
export function dayBudget(tasks, busy, date, now = new Date()) {
  if (date < ymd(now)) return null;
  const hour = (h) => { const d = new Date(date + 'T00:00'); d.setHours(h); return +d; }, start = hour(0), end = hour(24), from = Math.max(start, +now), night = NIGHT.map(([a, b]) => [hour(a), hour(b)]);
  const asleep = night.reduce((n, [a, b]) => n + sum(merged(busy, a, b)), 0) >= SLEEP * MIN, all = asleep ? busy : [...busy, ...night];
  const outside = (a, b) => Math.max(0, b - a - sum(merged(all, a, b)));
  const open = tasks.filter((t) => !t.done && t.due === date);
  const planned = open.reduce((n, t) => {
    const a = t.at ? new Date(`${date}T${t.at}`) : 0, long = lengthOf(t) * MIN;
    return n + (!t.at || a - -long <= from ? long : outside(Math.max(+a, from), Math.min(a - -long, end)));      // a block during work takes nothing from your free time
  }, 0);
  return { free: Math.round(outside(from, end) / MIN), planned: Math.round(planned / MIN), tasks: open };
}
export const lasts = (n) => (n < 60 ? `${n} min` : [Math.floor(n / 60) + ' h', n % 60 ? `${n % 60} min` : ''].filter(Boolean).join(' '));
export const about = (n) => lasts(Math.round(n / 5) * 5);
export function budgetLine({ free, planned }) {
  if (planned > free + 4) return `${about(free)} free · ${about(planned - free)} more planned than fits`;
  return `${about(free)} free` + (planned ? ` · ${about(planned)} planned` : '');
}
