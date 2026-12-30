// Your own blocks of time: { id, name, date (its first day), at, minutes, days, skip }. Nothing to tick off: they only say what a time is for.
// days: '' for that one day, or the days of the week it comes back on ('1,3', 0 = Sunday). skip: dates it does not come, with commas.
import { cleanTime, toMinutes, toTime } from './blocks.js';
import { ymd } from './dates.js';

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const cleanDays = (v) => [...new Set(String(v ?? '').split(',').filter((d) => /^[0-6]$/.test(d)))].sort().join(',');
// Whatever comes in (sync, a backup, the form): a sensible block, or null.
export function cleanOwn(b) {
  const at = cleanTime(b?.at), name = typeof b?.name === 'string' ? b.name.trim().slice(0, 120) : '';
  if (!at || !name || typeof b.id !== 'string' || !b.id || !DATE.test(b.date) || !Number.isInteger(b.minutes) || b.minutes < 5 || b.minutes > 1440) return null;
  return { id: b.id, name, date: b.date, at, minutes: b.minutes, days: cleanDays(b.days), skip: String(b.skip ?? '').split(',').filter((d) => DATE.test(d)).join(',') };
}
// From 22:00 to 06:00 is 8 hours: an end before the start is the next morning.
export const between = (from, to) => (toMinutes(to) - toMinutes(from) + 1440) % 1440 || 1440;
export const endOf = (b) => toTime(toMinutes(b.at) + b.minutes);

// Every time they come between two moments, also when they began the evening before: { block, title, day, start, end, date }.
export function occurrences(blocks, from, to) {
  const out = [];
  blocks.map(cleanOwn).filter(Boolean).forEach((block) => {
    const days = block.days.split(','), skip = new Set(block.skip.split(','));
    const d = new Date(from); d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0);
    for (let n = 0; n < 400 && ymd(d) <= ymd(to); n++, d.setDate(d.getDate() + 1)) {
      const date = ymd(d);
      if (block.days ? date < block.date || skip.has(date) || !days.includes(String(d.getDay())) : date !== block.date) continue;
      const start = new Date(`${date}T${block.at}`), end = new Date(start); end.setMinutes(end.getMinutes() + block.minutes);
      if (end > from && start < to) out.push({ block, title: block.name, day: false, start, end, date });
    }
  });
  return out;
}
