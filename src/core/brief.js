// What the Today page needs to decide: today's tasks in your order, facts about your day, and how long a task usually takes.
// There are no ready-made sentences here: the local model writes the advice (connectors/helper.js), and without it none is shown.
import { isRunning } from './blocks.js';
import { starFirst } from '../ui/lists.js';
import { ymd } from './dates.js';

// Typical minutes a day spent on a task, from your own focus sessions. null when there are none: never a made-up number.
export function usualMinutes(taskId, sessions) {
  const days = new Map();
  sessions.forEach((s) => { if (s.task === taskId) days.set(s.date, (days.get(s.date) || 0) + s.minutes); });
  if (!days.size) return null;
  return Math.max(1, Math.round([...days.values()].reduce((a, b) => a + b, 0) / days.size));
}

// Open tasks due today or earlier. Your own order first (rank), then stars, then the oldest date.
export function todayOrder(tasks, today, now = null) {
  const rank = (t) => (now != null && isRunning(t, today, now) ? -Infinity : t.rank ?? Infinity);
  return tasks.filter((t) => !t.done && t.due && t.due <= today)
    .sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)) || starFirst(a, b) || a.due.localeCompare(b.due));
}

// The way the arrows on Today walk through every open task: today's first, then planned days, then tasks without a date.
export function browseOrder(tasks, today, now = null) {
  const later = tasks.filter((t) => !t.done && t.due && t.due > today).sort((a, b) => a.due.localeCompare(b.due) || starFirst(a, b));
  return [...todayOrder(tasks, today, now), ...later, ...tasks.filter((t) => !t.done && !t.due).sort(starFirst)];
}

// Glasses of 250 ml for today: 1 ml for every kcal you burn on a usual day, minus the fifth that comes with food. A rule of thumb, never under 6 or over 12.
export function waterGoal(kcal) {
  const days = kcal.filter((v) => v > 1000);            // less than that: the watch was not worn all day
  return days.length ? Math.max(6, Math.min(12, Math.round(days.reduce((a, b) => a + b, 0) / days.length * 0.8 / 250))) : 8;
}

// How many tasks are open, and how many were marked done today (your own clock; a finished repeat counts, taking the tick away uncounts it).
export function taskCounts(tasks, today, active = tasks) {
  return { open: active.filter((t) => !t.done).length, finished: tasks.filter((t) => t.done && t.completedAt && ymd(new Date(t.completedAt)) === today).length };
}

// Topics of a journal entry: at most three, short, each once.
export function cleanTopics(list) {
  const out = [];
  list.forEach((t) => { t = String(t).replace(/[,\s]+/g, ' ').trim().slice(0, 30); if (t && !out.some((o) => o.toLowerCase() === t.toLowerCase())) out.push(t[0].toUpperCase() + t.slice(1)); });
  return out.slice(0, 3);
}
export const topicsOf = (e) => (e.topics ? cleanTopics(e.topics.split(',')) : []);

// How many tasks you finished on each of these days ('YYYY-MM-DD', oldest first).
export function finishedPerDay(tasks, days) {
  const n = new Map(days.map((d) => [d, 0]));
  tasks.forEach((t) => { if (!t.done || !t.completedAt || t.completedAt.slice(0, 10) < days[0].slice(0, 8)) return; const d = ymd(new Date(t.completedAt)); if (n.has(d)) n.set(d, n.get(d) + 1); });
  return [...n.values()];
}

// The five faces under "How do you feel?", stored as 1 to 5 in the journal.
export const FEELINGS = ['Heavy', 'Tired', 'Steady', 'Calm', 'Strong'];

// The facts about last night, in words. hours/score come from a device (or typed in), note is how you said you feel.
export function dayFacts({ hours, score, battery, quality, mood, note }) {
  const out = [];
  if (hours != null) out.push(`Slept ${hours} hours`);
  if (score != null) out.push(`Sleep score ${score} of 100`);
  if (battery != null) out.push(`Body Battery on waking ${battery} of 100`);
  if (hours == null && score == null && quality != null) out.push(`Sleep quality ${quality} of 5`);
  if (FEELINGS[mood - 1]) out.push(`They feel ${FEELINGS[mood - 1].toLowerCase()}`);
  if (note) out.push(`They say: ${note}`);
  return out.join('. ');
}

// Without a model: every line, comma, "and then" or "+" starts a new task. You correct the list before it is added.
export function splitText(text) {
  return text.split(/\n|;|,|\.\s|\.$|\s\+\s|\b(?:and\s+)?then\b/i)
    .map((s) => s.trim().replace(/^[-*•]\s+/, '').replace(/^\[[ x]?\]\s*/i, '').replace(/^\d+[.)]\s+/, '').replace(/^and\s+/i, '').trim())
    .filter((s) => s.length > 1).map((s) => ({ title: s[0].toUpperCase() + s.slice(1), when: 'today' }));
}
