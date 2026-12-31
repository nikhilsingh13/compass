// The small form for a block of time: a name, from when to when, and on which days. Press an empty hour for a new one, or a block to change it.
import { el, button, input, field, checkRow } from '../../ui/dom.js';
import { clockBox } from '../../ui/clock.js';
import { state } from '../../core/state.js';
import { addTimedTask, saveOwn, skipOwn, deleteOwn } from '../../core/model.js';
import { LENGTH, toMinutes, toTime } from '../../core/blocks.js';
import { between, endOf } from '../../core/own-blocks.js';
import { openPlan } from './plan-day.js';

const HOUR = 60;
let dlg = null;
const weekday = (n, width) => new Date(2023, 0, 1 + n).toLocaleDateString(undefined, { weekday: width });      // 1 January 2023 was a Sunday

// day: the day you pressed. at: the hour for a new block. id: the block to change. spot: { day, at }, the hour you pressed on it. slept: what your watch measured instead; the form keeps your plan.
export function openBlock(day, at, id = null, spot = null, slept = '') {
  const old = id && state.blocks.find((b) => b.id === id);
  if (id && !old) return;
  if (!dlg) { dlg = el('dialog', 'calm'); dlg.id = 'block'; document.body.append(dlg); dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); }; }
  const long = new Date(day + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }), close = () => dlg.close();
  const head = el('div', 'qhead'), x = button('✕', close, 'icon qclose'), form = el('form'), foot = el('div', 'qfoot');
  x.title = 'Close'; x.setAttribute('aria-label', 'Close'); dlg.setAttribute('aria-label', old ? 'Change this block' : `New block, ${long}`); head.append(el('span', null, long), x);

  const name = input('text', { maxLength: 120, autocomplete: 'off', placeholder: 'What is this time for?', value: old?.name || '' }), start = old?.at || at;
  name.setAttribute('aria-label', name.placeholder);
  const from = clockBox(input('text', { value: start, required: true })), to = clockBox(input('text', { value: old ? endOf(old) : toTime(toMinutes(start) + HOUR), required: true }));
  const times = el('div', 'when2'), next = el('p', 'muted'), days = el('div', 'weekdays'), on = new Set(old?.days ? old.days.split(',') : []);
  from.id = 'b-from'; to.id = 'b-to';
  [['From', from], ['To', to]].forEach(([text, box]) => { const f = field(text, box); f.firstChild.htmlFor = box.id; times.append(f); });
  let length = between(from.value, to.value), own = !!old;                // moving the start keeps the length; own: you chose the end yourself
  const say = () => { next.textContent = from.value && to.value && to.value <= from.value ? 'Until the next day.' : ''; };
  from.onchange = () => { if (from.value) to.value = toTime(toMinutes(from.value) + length); say(); };
  to.onchange = () => { if (from.value && to.value) { length = between(from.value, to.value); own = true; } say(); };

  days.setAttribute('role', 'group'); days.setAttribute('aria-label', 'Repeat on');
  [1, 2, 3, 4, 5, 6, 0].forEach((n) => {
    const d = String(n), b = button(weekday(n, 'short').slice(0, 2), () => { on.has(d) ? on.delete(d) : on.add(d); b.setAttribute('aria-pressed', String(on.has(d))); });
    b.title = weekday(n, 'long'); b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', String(on.has(d))); days.append(b);
  });
  const task = checkRow('A task, to tick off', false, (yes) => { if (!own && from.value) { length = yes ? LENGTH : HOUR; to.value = toTime(toMinutes(from.value) + length); say(); } });

  form.onsubmit = (e) => {
    e.preventDefault();
    if (!name.value.trim()) return name.focus();
    if (!from.value || !to.value) return;
    const what = { name: name.value, date: old?.date || day, at: from.value, minutes: Math.max(5, between(from.value, to.value)), days: [...on].join(',') };
    close();
    if (task.control.checked) addTimedTask(what); else saveOwn(what, old);
  };
  if (slept) form.append(el('p', 'muted', `${slept}. Below is your plan.`));
  form.append(name, times, next, el('p', 'k', 'Every week on'), days);
  if (old) {
    if (spot) foot.append(button(`New at ${spot.at}`, () => { close(); openBlock(spot.day, spot.at); }, 'quiet'));
    if (old.days) foot.append(button('Not on this day', () => { close(); skipOwn(old, day); }, 'quiet'));
    foot.append(button('Delete', () => { if (!old.days || confirm(`Delete “${old.name}” from every day?`)) { close(); deleteOwn(old); } }, 'quiet'));
  } else {
    form.append(task);
    foot.append(button('Choose from your tasks', () => { close(); openPlan(day, from.value || at); }, 'quiet'));
  }
  const save = button(old ? 'Save' : 'Add', null, 'primary'); save.type = 'submit'; foot.append(save); form.append(foot);
  dlg.replaceChildren(head, form); say(); dlg.showModal();
  if (!old) name.focus(); else x.focus();
}
