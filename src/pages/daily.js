// Daily data, grouped by where it comes from: your tasks, what your devices measured (with a 14-day trend), weather and mail. The form to type numbers in is only there when no device measures your sleep.
import { el, button, note, input, field } from '../ui/dom.js';
import { seg } from '../ui/widgets.js';
import { state } from '../core/state.js';
import { saveDay } from '../core/model.js';
import { settings } from '../core/settings.js';
import { todayStr, ymd, lastDays } from '../core/dates.js';
import { taskCounts, FEELINGS } from '../core/brief.js';
import { go } from '../core/router.js';
import { conditionCards, trend, spark } from '../features/conditions.js';
import { METRICS, metricFrom, sleepIsMeasured } from '../connectors/index.js';

export const wide = true;

const SHOWN = [['sleep.hours', 'h'], ['sleep.score', '/100'], ['body.now', '/100'], ['sleep.quality', '/5'], ['mood', '/5'], ['hr.resting', 'bpm'], ['steps', ''], ['workout', 'min'], ['meditation', 'min'], ['weight.kg', 'kg'], ['body.fat', '%'], ['body.muscle', 'kg'], ['body.age', 'years'],
  ['sleep.deep', 'min'], ['sleep.rem', 'min'], ['sleep.stress', ''], ['spo2', '%'], ['breathing', 'a min']];   // metric, unit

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
  mood: (get, date) => { const n = state.journal.filter((e) => e.date === date && e.mood != null).length; return (FEELINGS[get('mood') - 1] || '') + (n > 1 ? `, the last of ${n}` : ''); },
};

// The newest value of the last 14 days (with its day, if that is not today) and the trend. Nothing measured: no tile.
function tile(metric, unit, today) {
  const values = trend(metric, 14), at = values.findLastIndex((v) => v != null);
  if (at < 0) return null;
  const date = ymd(lastDays(14)[at]), t = el('div', 'tile'), { v, by } = metricFrom(date, metric);
  const day = date === today ? '' : new Date(date + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
  t.append(el('span', 'k', METRICS[metric]), el('div', 'wbig', `${v.toLocaleString('en')}${unit ? ' ' + unit : ''}`));
  const more = (MORE[metric] || (() => ''))((m) => metricFrom(date, m)?.v, date);
  if (day || more) t.append(el('div', 'src', [day, more].filter(Boolean).join(' · ')));
  if (values.filter((x) => x != null).length > 2) t.append(spark(values), el('div', 'src', 'last 14 days'));    // fewer days are not a trend yet
  return { t, by };
}

// One box: every open task, and what you marked as done today.
function tasksTile(today) {
  const t = el('div', 'tile click'), { open, finished } = taskCounts(state.tasks, today), row = el('div', 'counts');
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
  const add = (source, t) => { if (!groups.has(source)) groups.set(source, el('div', 'tiles')); groups.get(source).append(t); };
  root.append(el('h2', 'page-title', 'Daily data'),
    ...(measured ? [] : [note('Type in a few numbers below, or connect a device in Settings.')]));
  add('Your tasks', tasksTile(today));
  SHOWN.forEach(([metric, unit]) => {
    const t = measured && metric === 'sleep.quality' ? null : tile(metric, unit, today);   // your own score, only while nothing is measured
    if (t) add(t.by === 'Manual check-in' ? 'Typed in by you' : 'From ' + t.by, t.t);
  });
  conditionCards(add);
  groups.forEach((grid, source) => root.append(el('h3', null, source), grid));
  if (!measured) root.append(handEntry(today));
}
