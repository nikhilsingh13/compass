// A block is a task with a time: at ('14:00'), how long (minutes) and, if you like, a quiet reminder some minutes before. Without a time it is a task for the whole day.
export const LENGTH = 30, BEFORE = 10;                    // minutes, when you do not say otherwise
const pad = (n) => String(n).padStart(2, '0');
const whole = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null);

// Whatever comes in (sync, a backup, a form): a real time and sensible numbers, or null.
export const cleanTime = (v) => { const m = /^([01]\d|2[0-3]):([0-5]\d)(?::\d\d)?$/.exec(typeof v === 'string' ? v : ''); return m ? `${m[1]}:${m[2]}` : null; };
export function cleanBlock({ at, minutes, remind } = {}) {
  at = cleanTime(at);
  return { at, minutes: at ? whole(minutes, 5, 1440) || LENGTH : null, remind: at ? whole(remind, 1, 120) : null };
}
export const NO_BLOCK = cleanBlock();

export const toMinutes = (at) => Number(at.slice(0, 2)) * 60 + Number(at.slice(3));
export const toTime = (n) => `${pad(Math.floor(n / 60) % 24)}:${pad(n % 60)}`;
export const blockText = (t) => (t.at ? `${t.at} to ${toTime(toMinutes(t.at) + (t.minutes || LENGTH))}` : '');
// Is this the block you are in, at so many minutes after midnight?
export const isRunning = (t, today, now) => !!t.at && !t.done && t.due === today && now >= toMinutes(t.at) && now < toMinutes(t.at) + (t.minutes || LENGTH);
