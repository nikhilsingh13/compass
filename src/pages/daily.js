// Daily data: what your connected devices say about today, a 14-day trend, and a hand-entry form.
import { el, button, note, input, field } from '../ui/dom.js';
import { seg } from '../ui/widgets.js';
import { state } from '../core/state.js';
import { saveDay } from '../core/model.js';
import { settings } from '../core/settings.js';
import { todayStr, ymd, lastDays } from '../core/dates.js';
import { CONNECTORS, METRICS, metricFrom } from '../connectors/index.js';

export const wide = true;

const SHOWN = [['sleep.hours', 'h'], ['sleep.score', '/100'], ['sleep.quality', '/5'], ['mood', '/5'], ['hr.resting', 'bpm'], ['steps', ''], ['weight.kg', 'kg']];   // metric, unit

const trend = (metric, n) => lastDays(n).map((d) => { const m = metricFrom(ymd(d), metric); return m ? m.v : null; });

function spark(values) {
  const box = el('div', 'spark'), max = Math.max(...values.filter((v) => v != null), 1);
  values.forEach((v) => { const b = el('span', v == null ? 'gap' : ''); b.style.height = v == null ? '3px' : Math.max(6, Math.round((v / max) * 100)) + '%'; box.append(b); });
  return box;
}

function tile(metric, unit, today) {
  const t = el('div', 'tile'), now = metricFrom(today, metric);
  t.append(el('span', 'k', METRICS[metric]));
  if (now) t.append(el('div', 'wbig', `${now.v}${unit ? ' ' + unit : ''}`), el('div', 'src', now.by));
  else {
    const need = CONNECTORS.filter((c) => c.status() === 'planned' && c.provides.includes(metric)).map((c) => c.name.split(' (')[0]);
    t.append(el('div', 'wbig muted', 'No data'), el('div', 'src', need.length ? 'Needs ' + need.join(' or ') : 'No connector provides this'));
  }
  const values = trend(metric, 14);
  if (values.some((v) => v != null)) t.append(spark(values), el('div', 'src', 'last 14 days'));
  return t;
}

// The fallback: type it in.
function handEntry(today) {
  const box = el('details', 'card'), log = state.days[today] || {};
  const draft = { quality: log.quality ?? null, mood: log.mood ?? null };
  box.open = !metricFrom(today, 'sleep.hours');
  box.append(el('summary', null, 'Enter by hand (until a device is connected)'));
  const hours = input('number', { min: 0, max: 24, step: 0.25, value: log.sleep ?? '' });
  box.append(field('Hours slept last night', hours));
  if (settings.manual.quality) box.append(field('Sleep quality (1 poor, 5 great)', seg(draft.quality, (n) => { draft.quality = n; })));
  if (settings.manual.mood) box.append(field('Mood / energy now (1 low, 5 high)', seg(draft.mood, (n) => { draft.mood = n; })));
  box.append(button(log.sleep != null || log.mood ? 'Update' : 'Save', () => {
    const h = hours.value === '' ? null : Math.min(24, Math.max(0, Number(hours.value)));
    saveDay(today, { sleep: Number.isFinite(h) ? h : null, quality: draft.quality, mood: draft.mood });
  }, 'primary'));
  return box;
}

export function render(root) {
  const today = todayStr(), grid = el('div', 'tiles');
  root.append(el('h2', 'page-title', 'Daily data'),
    note('Comes from your connected devices. Garmin and Withings are planned (see Settings). Until then you can enter a few numbers by hand.'));
  SHOWN.forEach(([metric, unit]) => grid.append(tile(metric, unit, today)));
  root.append(grid, handEntry(today));
}
