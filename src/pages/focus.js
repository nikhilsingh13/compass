// Focus settings: design your own rhythm, and see the last 7 days. Also shown inside Settings.
import { el, button, note, field, input, checkRow } from '../ui/dom.js';
import { state, notify } from '../core/state.js';
import { lastDays, ymd } from '../core/dates.js';
import { LEN, CFG, saveFocusConfig } from '../features/focus/config.js';
import { applyFocusConfig } from '../features/focus/timer.js';

const FIELDS = [   // key, label, current value, min, max
  ['focus', 'Focus (minutes)', () => LEN.focus, 1, 180], ['short', 'Short break (minutes)', () => LEN.short, 1, 60],
  ['long', 'Long break (minutes)', () => LEN.long, 1, 120], ['every', 'Long break after N sessions', () => CFG.every, 2, 12],
  ['daily', 'Daily session goal', () => CFG.daily, 1, 24],
];
const PRESETS = [['Classic 25/5', [25, 5, 15, 4]], ['Deep work 50/10', [50, 10, 30, 3]], ['Quick 15/3', [15, 3, 10, 4]]];   // focus, short, long, every

function weekBars() {
  const wk = el('div', 'week');
  lastDays(7).forEach((d) => {
    const mine = state.sessions.filter((x) => x.date === ymd(d)), mins = mine.reduce((a, x) => a + x.minutes, 0);
    const bar = el('div', 'bar'), fill = el('div', 'fill');
    fill.style.width = Math.min(100, Math.round((mine.length / CFG.daily) * 100)) + '%'; bar.append(fill);
    wk.append(el('span', 'muted', d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })), bar, el('span', 'muted', `${mine.length} · ${mins} min`));
  });
  return wk;
}

export function render(root) {
  const inputs = {}, grid = el('div', 'formgrid');
  FIELDS.forEach(([key, label, value, min, max]) => { inputs[key] = input('number', { min, max, value: value() }); grid.append(field(label, inputs[key])); });
  const auto = checkRow('Start the next phase automatically', CFG.autostart, null, 'check');
  const presets = el('div', 'presets');
  PRESETS.forEach(([name, v]) => presets.append(button(name, () => ['focus', 'short', 'long', 'every'].forEach((k, n) => { inputs[k].value = v[n]; }))));

  const saveBtn = button('Save', () => {
    const num = (k, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(inputs[k].value)) || lo));
    LEN.focus = num('focus', 1, 180); LEN.short = num('short', 1, 60); LEN.long = num('long', 1, 120);
    CFG.every = num('every', 2, 12); CFG.daily = num('daily', 1, 24); CFG.autostart = auto.control.checked;
    saveFocusConfig(); applyFocusConfig(); notify();
    saveBtn.textContent = 'Saved ✓'; setTimeout(() => { saveBtn.textContent = 'Save'; }, 1500);
  }, 'primary');

  root.append(el('h2', 'page-title', 'Focus settings'), note('Design your own rhythm. Pick a preset or set your own numbers.'),
    presets, grid, auto, el('p'), saveBtn, el('h3', null, 'Last 7 days'), weekBars());
}
