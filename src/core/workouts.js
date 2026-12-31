// Workouts from your watch and meditations from your phone, both called sessions: { id, date, start, finish (milliseconds), name, kind, avg, max (heart rate) }. The phone app brings them, sync takes them further.
// This file cleans them, puts them into words, and finds the task a workout finishes.
import { ymd } from './dates.js';

const KINDS = ['', 'Badminton', 'Baseball', 'Basketball', 'Cycling', 'Indoor cycling', 'Boot camp', 'Boxing', 'Calisthenics', 'Cricket', 'Dancing', 'Exercise class', 'Fencing', 'American football', 'Australian football', 'Frisbee', 'Golf', 'Breathing', 'Gymnastics',
  'Handball', 'Interval training', 'Hiking', 'Ice hockey', 'Ice skating', 'Martial arts', 'Paddling', 'Paragliding', 'Pilates', 'Racquetball', 'Climbing', 'Roller hockey', 'Rowing', 'Rugby', 'Running', 'Treadmill', 'Sailing', 'Diving', 'Skating', 'Skiing', 'Snowboarding',
  'Snowshoeing', 'Football', 'Softball', 'Squash', 'Stairs', 'Strength', 'Stretching', 'Surfing', 'Swimming', 'Swimming', 'Table tennis', 'Tennis', 'Volleyball', 'Walking', 'Water polo', 'Weightlifting', 'Wheelchair', 'Yoga', '', 'Stairs', 'Elliptical', 'Rowing'];      // by Android's number
const kindName = (kind) => (Number.isInteger(kind) && KINDS[kind]) || '';      // a damaged kind has no name
const CALM = 100, WALK = 53;                             // our own number for a meditation; Android has none
// The sorts of session: the words a task may use for it, and how many minutes count. A new sort is one more line here.
export const SORTS = {
  workout: { label: 'Workouts', kinds: null, words: ['workout', 'gym', 'training', 'exercise'], least: 15 },
  meditation: { label: 'Meditation', kinds: [17, CALM], words: ['meditation', 'meditate', 'meditating', 'mindfulness', 'breathing'], least: 3 },
};
export const sortOf = (w) => Object.keys(SORTS).find((s) => SORTS[s].kinds?.includes(w.kind)) || 'workout';

const whole = (v) => (Number.isFinite(v) && v > 0 && v < 400 ? Math.round(v) : null);
const fine = (w) => w && typeof w.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w.date) && [w.start, w.finish].every((t) => Number.isFinite(t) && t > 0 && t < 4e12) && w.finish > w.start && w.finish - w.start < 2 * 864e5;
export const goodWorkouts = (list) => list.filter(fine);
const clock = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const minutesOf = (w) => Math.max(1, Math.round((w.finish - w.start) / 60000));
export const nameOf = (w) => String(w.name || kindName(w.kind) || (sortOf(w) === 'workout' ? 'Workout' : SORTS[sortOf(w)].label)).slice(0, 80);
export const timesOf = (w) => `${clock(w.start)} to ${clock(w.finish)}`;
export const heartOf = (w) => [w.avg && `average ${w.avg}`, w.max && `highest ${w.max}`].filter(Boolean).join(', ');
export const workoutLine = (w) => `${nameOf(w)}, ${timesOf(w)}, ${minutesOf(w)} min${heartOf(w) ? `, heart rate ${heartOf(w)}` : ''}`;

// What the phone sends, put next to what is known. Garmin may correct a workout: one at the same time takes its place, and a known heart rate stays.
export function withWorkouts(known, sent) {
  const out = new Map(known.map((w) => [w.id, w])); let changed = false;
  const list = (Array.isArray(sent) ? sent : []).filter(fine), id = (s) => (s.kind === CALM ? 'calm-' : 'garmin-') + s.start, now = new Set(list.map(id));
  list.forEach((s) => {
    const w = { id: id(s), date: s.date, start: s.start, finish: s.finish, name: String(s.name || '').slice(0, 80), kind: Number.isInteger(s.kind) ? s.kind : null, avg: whole(s.avg), max: whole(s.max) };
    const old = out.get(w.id); w.avg ??= old?.avg ?? null; w.max ??= old?.max ?? null;
    if (old && Object.keys(w).every((k) => (old[k] ?? null) === w[k])) return;
    [...out.values()].forEach((o) => { if (!now.has(o.id) && sortOf(o) === sortOf(w) && o.start < w.finish && o.finish > w.start) out.delete(o.id); });
    out.set(w.id, w); changed = true;
  });
  return changed ? [...out.values()].sort((a, b) => a.start - b.start) : null;
}

// ---------- which task does a session finish? ----------
// "Tuesday workout", "Gym", "Morning meditation 10 min", "Yoga": the sort of session, its own kind or the app it came from, and else only words like these. So "Buy gym shoes" is never ticked.
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], PARTS = { morning: [0, 12], afternoon: [12, 17], evening: [17, 24] };
const ALSO = new Set(['strength', 'cardio', 'daily', 'today', 'todays', 'session', 'class', 'the', 'my', 'at', 'in', 'do', 'for', 'a', ...Object.keys(PARTS)]);
const split = (text) => text.toLowerCase().replace(/work[\s-]out/g, 'workout').replace(/['’]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const dayOf = (w) => DAYS.findIndex((d) => w === d || w === d + 's' || w === d.slice(0, 3));

// What a title asks for: { day (0 to 6, or -1), part, minutes }, or null when it is about something else.
function asked(title, sort, sessions, apps) {
  let minutes = 0;
  const words = split(title.replace(/(\d{1,3})\s*(minutes|mins|min|m)\b/i, (_, n) => { minutes = Number(n); return ' '; }));
  const names = [...SORTS[sort].words.map((w) => [w]), ...sessions.map((w) => split(kindName(w.kind))).filter((l) => l.length), ...apps.map((a) => [a])];
  const named = names.filter((l) => l.every((w) => words.includes(w))).flat();
  if (!named.length || !words.every((w) => named.includes(w) || ALSO.has(w) || dayOf(w) >= 0)) return null;
  const days = [...new Set(words.map(dayOf).filter((n) => n >= 0))], parts = Object.keys(PARTS).filter((p) => words.includes(p));
  return days.length > 1 || parts.length > 1 ? null : { day: days[0] ?? -1, part: parts[0] || '', minutes };
}
// Is this the name of a task for a workout or a meditation? The sort, or null.
export const sortNamed = (title, sessions = []) => Object.keys(SORTS).find((s) => asked(title, s, sessions.filter((w) => sortOf(w) === s), [])) || null;
// Planned on that day, or no date but the right weekday in the name. A task for every day also counts when it was still open from before.
function planned(t, day, date) {
  if (day >= 0 && day !== new Date(date + 'T12:00').getDay()) return false;
  return t.due === date || (!t.due && day >= 0) || (t.repeat === 'daily' && !!t.due && t.due < date);
}
// The words of an app's technical name, so a task may be called after the app: "org.example.calm" gives example, calm.
export const appWords = (names) => [...new Set(names.flatMap((n) => String(n).toLowerCase().split('.').slice(1)))].filter((w) => w.length > 3 && w !== 'android' && w !== 'mobile');

// The next open task that a session finishes, or null: { task, sessions, key }. used holds the keys that had their turn: each day, sort and part of the day ticks once.
export function nextTick(tasks, list, from, used, apps = []) {
  const recent = goodWorkouts(list).filter((w) => w.date >= from && w.kind !== WALK);
  for (const date of [...new Set(recent.map((w) => w.date))].sort()) for (const sort of Object.keys(SORTS)) {
    const all = recent.filter((w) => w.date === date && sortOf(w) === sort && minutesOf(w) >= SORTS[sort].least);
    for (const part of ['', ...Object.keys(PARTS)]) {
      const [a, b] = PARTS[part] || [0, 24], sessions = all.filter((w) => { const h = new Date(w.start).getHours(); return h >= a && h < b; });
      const key = [date, sort === 'workout' ? '' : sort, part].filter(Boolean).join(' '), total = sessions.reduce((n, w) => n + minutesOf(w), 0);
      if (!sessions.length || used.has(key)) continue;
      const fits = tasks.filter((t) => { if (t.done) return false; const q = asked(t.title, sort, sessions, sort === 'workout' ? [] : apps); return q && q.part === part && total >= q.minutes && planned(t, q.day, date); });
      if (fits.length) return { task: fits.find((t) => t.due === date) || fits[0], sessions, key };
    }
  }
  return null;
}
export const lastWeek = () => { const d = new Date(); d.setDate(d.getDate() - 6); return ymd(d); };
