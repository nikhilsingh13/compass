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

// busy: pairs of moments. Everything in minutes, or null for a day that is over. Today counts from now.
//   span (what is left of the day) - taken (sleep, blocks, appointments) - planned (open tasks) = free, below zero when it does not fit
//   tasks: [{ t, takes }]: a task during work takes nothing from your own time. night: nobody put sleep in the calendar, so the usual night is taken off.
//   plan: busy with the sleep as you planned it. Only that says whether the coming night is in the calendar; last night's real sleep does not.
export function dayBudget(tasks, busy, date, now = new Date(), plan = busy) {
  if (date < ymd(now)) return null;
  const hour = (h) => { const d = new Date(date + 'T00:00'); d.setHours(h); return +d; }, start = hour(0), end = hour(24), from = Math.max(start, +now), nights = NIGHT.map(([a, b]) => [hour(a), hour(b)]);
  const slept = nights.reduce((n, [a, b]) => n + sum(merged(plan, a, b)), 0) >= SLEEP * MIN, all = slept ? busy : [...busy, ...nights];
  const outside = (a, b) => Math.max(0, b - a - sum(merged(all, a, b))), five = (ms) => Math.round(ms / MIN / 5) * 5;      // in steps of five minutes, so what you read adds up
  const list = tasks.filter((t) => !t.done && t.due === date).map((t) => {
    const a = t.at ? +new Date(`${date}T${t.at}`) : 0, long = lengthOf(t) * MIN;
    return { t, takes: five(!t.at || a + long <= from ? long : outside(Math.max(a, from), Math.min(a + long, end))) };
  });
  const span = five(end - from), taken = five(end - from - outside(from, end)), planned = list.reduce((n, x) => n + x.takes, 0);
  return { span, taken, planned, free: span - taken - planned, night: !slept, tasks: list };
}
export const lasts = (n) => (n < 60 ? `${n} min` : [Math.floor(n / 60) + ' h', n % 60 ? `${n % 60} min` : ''].filter(Boolean).join(' '));
