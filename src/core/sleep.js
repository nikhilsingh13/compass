// Your real sleep, as the watch measured it, in the place of the sleep you planned. The block itself is never changed: only what the calendar and the budget show.
import { ymd } from './dates.js';

const HOUR = 36e5, LEAST = 3 * HOUR, NEAR = 4 * HOUR, NAMED = /\b(sleep|sleeping|asleep|bedtime)\b/i;
const minute = (v) => Number.isInteger(v) && v >= 0 && v < 1440;
const clock = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const times = (a) => `${clock(a.start)} to ${clock(a.end)}`;

// The nights that touch the time between two moments: { date (the day you woke up), start, end }. read(date, metric) gives minutes since midnight.
export function nights(read, from, to) {
  const out = [], d = new Date(from); d.setHours(12, 0, 0, 0);
  for (let n = 0; n < 400; n++, d.setDate(d.getDate() + 1)) {
    const date = ymd(d), a = read(date, 'sleep.start'), b = read(date, 'sleep.end'), start = new Date(date + 'T00:00'), end = new Date(start);
    if (minute(a) && minute(b) && a !== b) {
      if (a > b) start.setDate(start.getDate() - 1);                  // asleep before midnight
      start.setHours(0, a); end.setHours(0, b);
      if (end > from && start < to) out.push({ date, start, end });
    }
    if (ymd(d) > ymd(to)) break;                                      // the day after is looked at too: its night may begin the evening before
  }
  return out;
}

// Each night takes the place of the planned sleep it shares most time with, or else of one at most four hours away. Without a plan it stands by itself.
export function withSleep(list, slept, by = 'Garmin') {
  const out = [...list], used = new Set();
  slept.forEach((s) => {
    const shared = (a) => Math.min(a.end, s.end) - Math.max(a.start, s.start);      // below zero: the time in between
    const [plan] = out.filter((a) => !a.day && !used.has(a) && NAMED.test(a.title) && a.end - a.start >= LEAST && shared(a) > -NEAR).sort((a, b) => shared(b) - shared(a));
    const real = { ...(plan || { day: false }), start: s.start, end: s.end, slept: true };
    real.title = plan ? `${plan.title} (${by}), planned ${times(plan)}` : `Sleep (${by})`;
    real.long = `${plan ? plan.title : 'Sleep'} ${times(s)} (${by})${plan ? `, planned ${times(plan)}` : ''}`;      // where the hours are not written next to it
    used.add(real);
    if (plan) out[out.indexOf(plan)] = real; else out.push(real);
  });
  return out;
}
