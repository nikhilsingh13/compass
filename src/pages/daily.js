// Data: your tasks, your body metrics (each with a line through the days), weather and mail, in parts you can fold away.
// The form to type numbers in is only there when no device measures your sleep.
import { el, button, note, input, field } from '../ui/dom.js';
import { seg } from '../ui/widgets.js';
import { state } from '../core/state.js';
import { goodWorkouts, nameOf, timesOf, heartOf, sortOf } from '../core/workouts.js';
import { activeTasks } from '../core/archive.js';
import { saveDay } from '../core/model.js';
import { settings } from '../core/settings.js';
import { todayStr, ymd, lastDays } from '../core/dates.js';
import { taskCounts, FEELINGS } from '../core/brief.js';
import { go, refresh } from '../core/router.js';
import { line } from '../ui/chart.js';
import { readJSON, writeJSON } from '../core/storage.js';
import { conditionCards, beatsTile, trend } from '../features/conditions.js';
import { METRICS, metricFrom, sleepIsMeasured } from '../connectors/index.js';

export const wide = true;

const SHOWN = [['sleep.hours', 'h'], ['hr.resting', 'bpm'], ['steps', ''], ['kcal', 'kcal'], ['weight.kg', 'kg'], ['body.fat', '%'], ['body.muscle', 'kg'], ['body.age', 'years'], ['workout', 'min'], ['meditation', 'min'],
  ['body.now', '/100'], ['sleep.score', '/100'], ['sleep.deep', 'min'], ['sleep.rem', 'min'], ['sleep.stress', ''], ['spo2', '%'], ['breathing', 'a min'], ['sleep.quality', '/5'], ['mood', '/5']];   // metric, unit

const sessionWords = (sort, date) => goodWorkouts(state.workouts).filter((w) => w.date === date && sortOf(w) === sort).map((w) => `${nameOf(w)}, ${timesOf(w)}${heartOf(w) ? `, heart rate ${heartOf(w)}` : ''}`).join(' · ');
// A quiet second line that says more about the same thing, instead of more boxes. get(metric) is that day's value, if there is one.
const MORE = {
  'body.now': (get) => (get('body.battery') != null ? `${get('body.battery')} on waking` : ''),
  'hr.resting': (get) => (get('hr.min') != null && get('hr.max') != null ? `${get('hr.min')} to ${get('hr.max')} during the day` : ''),
  steps: (get) => [get('distance') && `${get('distance')} km`, get('floors') && `${get('floors')} floors`].filter(Boolean).join(', '),
  'sleep.stress': (get) => (get('stress.day') != null ? `${get('stress.day')} over the day` : ''),
  spo2: (get) => (get('spo2.min') != null ? `lowest ${get('spo2.min')} %` : ''),
  breathing: (get) => (get('breathing.day') != null ? `${get('breathing.day')} awake` : ''),
  'weight.kg': (get) => (get('scale.pulse') ? `pulse ${get('scale.pulse')} on the scale` : ''),
  'body.fat': (get) => [get('body.fatkg') && `${get('body.fatkg')} kg`, get('body.visceral') && `visceral ${get('body.visceral')}`].filter(Boolean).join(', '),
  'body.muscle': (get) => [get('body.water') && `water ${get('body.water')} kg`, get('body.bone') && `bone ${get('body.bone')} kg`].filter(Boolean).join(', '),
  'body.age': (get) => (get('body.kcal') ? `${get('body.kcal').toLocaleString('en')} kcal a day at rest` : ''),
  workout: (get, date) => sessionWords('workout', date), meditation: (get, date) => sessionWords('meditation', date),
  mood: (get, date) => { const n = state.journal.filter((e) => e.date === date && e.mood != null).length; return (FEELINGS[get('mood') - 1] || '') + (n > 1 ? `, the last of ${n}` : ''); },
};

// How far back the lines go. A year is drawn as weekly averages, so it stays a line and not a hedge.
const RANGES = [[14, '2 weeks'], [91, '3 months'], [364, 'Year']];
let range = 14;                                           // remembered while the app is open
const weekly = (values) => Array.from({ length: Math.ceil(values.length / 7) }, (_, w) => { const l = values.slice(w * 7, w * 7 + 7).filter((v) => v != null); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; });
const BODY = 'Body metrics';
const short = (v) => (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('en');
const RUNNING = new Set(['steps', 'kcal']);              // still counting today: the line ends yesterday, or it would seem to crash every morning
function dayWords(date, today) {
  if (date === today) return '';
  return date === ymd(lastDays(2)[0]) ? 'Yesterday' : new Date(date + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
}

// The newest value of the last year, its day when that is not today, and the line.
// Something you measure now and then (the scale) gets a longer line when the chosen time holds fewer than three numbers.
function tile(metric, unit, today) {
  const year = trend(metric, 364), at = year.findLastIndex((v) => v != null);
  if (at < 0) return null;
  const date = ymd(lastDays(364)[at]), t = el('div', 'tile'), { v, by } = metricFrom(date, metric), day = dayWords(date, today), get = (m) => metricFrom(date, m)?.v;
  t.append(el('span', 'k', METRICS[metric]), el('div', 'wbig', `${v.toLocaleString('en')}${unit ? ' ' + unit : ''}`));
  const more = [day, (MORE[metric] || (() => ''))(get, date)].filter(Boolean).join(' · ');
  if (more) t.append(el('div', 'src', more));
  if (RUNNING.has(metric) && !day) year[year.length - 1] = null;
  const days = RANGES.find(([n]) => n >= range && year.slice(-n).filter((x) => x != null).length > 2);
  if (days) {
    const [n, words] = days, part = year.slice(-n), { svg, lo, hi } = line(n > 100 ? weekly(part) : part, `${METRICS[metric]}, ${words}`);
    t.append(svg, el('div', 'src', (lo === hi ? `always ${short(lo)}` : `${short(lo)} to ${short(hi)}`) + (n !== range ? `, ${words.toLowerCase()}` : '')));
  }
  return { metric, t, by };
}

// A part of the page you can fold away. What you folded stays folded on this device.
const KEY = 'compass.data.folded', folded = new Set(readJSON(KEY, []));
function part(name, ...inside) {
  const box = el('details', 'part');
  box.open = !folded.has(name);
  box.append(el('summary', null, name), ...inside);
  box.ontoggle = () => { box.open ? folded.delete(name) : folded.add(name); writeJSON(KEY, [...folded]); };
  return box;
}

// One box: every open task, and what you marked as done today.
function tasksTile(today) {
  const t = el('div', 'tile click'), { open, finished } = taskCounts(state.tasks, today, activeTasks()), row = el('div', 'counts');
  [[open, 'open'], [finished, 'finished today']].forEach(([n, label]) => { const c = el('div'); c.append(el('div', 'wbig', n.toLocaleString('en')), el('div', 'src', label)); row.append(c); });
  t.append(row); t.onclick = () => go('tasks');
  return t;
}

// The fallback: type it in.
function handEntry(today) {
  const box = el('details', 'card'), log = state.days[today] || {};
  const draft = { quality: log.quality ?? null };
  box.open = !metricFrom(today, 'sleep.hours');
  box.append(el('summary', null, 'Enter by hand'));
  const hours = input('number', { min: 0, max: 24, step: 0.25, value: log.sleep ?? '' });
  box.append(field('Hours slept last night', hours));
  if (settings.manual.quality) box.append(field('Sleep quality (1 poor, 5 great)', seg(draft.quality, (n) => { draft.quality = n; })));
  box.append(button(log.sleep != null ? 'Update' : 'Save', () => {
    const h = hours.value === '' ? null : Math.min(24, Math.max(0, Number(hours.value)));
    saveDay(today, { ...log, sleep: Number.isFinite(h) ? h : null, quality: draft.quality });
  }, 'primary'));
  return box;
}

export function render(root) {
  const today = todayStr(), measured = sleepIsMeasured(), groups = new Map();
  const add = (name, t) => { if (!groups.has(name)) groups.set(name, el('div', 'tiles')); groups.get(name).append(t); };
  root.append(el('h2', 'page-title', 'Data'),
    ...(measured ? [] : [note('Type in a few numbers below, or connect a device in Settings.')]));
  add('Tasks', tasksTile(today));
  const tiles = SHOWN.filter(([metric]) => !(measured && metric === 'sleep.quality')).map(([metric, unit]) => tile(metric, unit, today)).filter(Boolean);      // your own score, only while nothing is measured
  const beats = beatsTile(), sources = [...new Set(tiles.map((t) => t.by).filter((by) => by !== 'Manual check-in'))];
  if (beats) tiles.splice(tiles.findIndex((t) => t.metric === 'hr.resting') + 1, 0, { t: beats });
  tiles.forEach((t) => add(BODY, t.t));
  conditionCards(add);
  groups.forEach((grid, name) => {
    if (name !== BODY) { root.append(part(name, grid)); return; }
    const pick = el('div', 'seg views ranges');
    RANGES.forEach(([n, words]) => { const b = button(words, () => { range = n; refresh(); }, n === range ? 'on' : ''); b.setAttribute('aria-pressed', String(n === range)); pick.append(b); });
    root.append(part(name, pick, grid, ...(sources.length ? [note(`Measured by ${sources.join(' and ')}.`)] : [])));
  });
  if (!measured) root.append(handEntry(today));
}
