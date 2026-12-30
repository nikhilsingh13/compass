// Plan one day: type something new, or tick tasks you already have and put them all on that day. With a time they become blocks, one after the other.
// Unfinished tasks from past days come first, then starred ones, then the rest by goal. Planned later days are only found by searching.
import { el, button, note, input } from '../../ui/dom.js';
import { activeTasks } from '../../core/archive.js';
import { goalPath } from '../../ui/lists.js';
import { planDay, tasksOn } from '../../core/model.js';
import { todayStr, shortDate } from '../../core/dates.js';
import { nameKey } from '../../core/doubles.js';
import { aroundLines } from './layers.js';
import { openBlock } from './block-form.js';

const STEP = 30;
let dlg = null, date = '', shown = STEP;
const picked = new Set();                          // in the order you tick them

export function choices(tasks, day, today, words = '') {
  const needle = nameKey(words), seen = new Set();
  const place = (t) => (t.due && t.due < today ? 0 : t.starred ? 1 : t.goalId ? 2 : 3);
  return tasks.filter((t) => !t.done && t.due !== day && !t.repeat && (needle ? nameKey(t.title).includes(needle) : !t.due || t.due < today))
    .sort((a, b) => place(a) - place(b) || (place(a) === 0 ? b.due.localeCompare(a.due) : place(a) === 2 ? goalPath(a).localeCompare(goalPath(b)) : 0))
    .filter((t) => { const k = nameKey(t.title); if (seen.has(k)) return false; seen.add(k); return true; });      // a task you have twice is offered once
}

export function openPlan(day, at = null) {
  if (!dlg) { dlg = el('dialog', 'calm'); dlg.id = 'plan'; document.body.append(dlg); dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); }; }
  date = day; shown = STEP; picked.clear();
  const noon = new Date(day + 'T12:00'), name = noon.toLocaleDateString(undefined, { weekday: 'long' }), full = noon.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + (at ? `, ${at}` : '');
  const head = el('div', 'qhead'), x = button('✕', () => dlg.close(), 'icon qclose'), form = el('form'), words = input('text', { maxLength: 200, autocomplete: 'off', placeholder: 'Something new, or search' });
  const fresh = button('', () => form.requestSubmit(), 'quiet'), list = el('div', 'picks'), foot = el('div', 'qfoot'), add = button('', () => { planDay([...picked], date, null, at); dlg.close(); }, 'primary'), there = note('');
  x.title = 'Close'; x.setAttribute('aria-label', 'Close'); dlg.setAttribute('aria-label', full); words.setAttribute('aria-label', words.placeholder);
  head.append(el('span', null, full), x); form.append(words); foot.append(button('A block of time', () => { dlg.close(); openBlock(date, at || (date === todayStr() && new Date().getHours() < 23 ? `${String(new Date().getHours() + 1).padStart(2, '0')}:00` : '09:00')); }, 'quiet'), add);
  const fixed = aroundLines(day);

  function count() { add.disabled = !picked.size; add.textContent = picked.size ? `Add ${picked.size} to ${name}` : `Add to ${name}`; }
  function draw() {
    const typed = words.value.trim(), found = choices(activeTasks(), date, todayStr(), typed), open = tasksOn(date).filter((t) => !t.done);
    there.textContent = open.length ? 'Already there: ' + open.slice(0, 4).map((t) => t.title).join(', ') + (open.length > 4 ? ` and ${open.length - 4} more` : '') : 'Nothing planned yet.';
    fresh.hidden = !typed; fresh.textContent = `+ Add “${typed}”`;
    list.replaceChildren(...found.slice(0, shown).map((t) => {
      const row = el('label', 'check pick'), box = input('checkbox', { checked: picked.has(t.id) }), text = el('span');
      box.onchange = () => { if (box.checked) picked.add(t.id); else picked.delete(t.id); count(); };
      text.append(t.title, el('small', null, [t.due && (t.due < todayStr() ? 'left from ' : 'planned for ') + shortDate(t.due), t.starred && '★', goalPath(t)].filter(Boolean).join(' · ')));
      row.append(box, text); return row;
    }));
    if (found.length > shown) list.append(button(`Show more (${found.length - shown})`, () => { shown += STEP; draw(); }, 'quiet'));
    count();
  }
  words.oninput = () => { shown = STEP; draw(); };
  form.onsubmit = (e) => { e.preventDefault(); const v = words.value.trim(); if (!v) return; words.value = ''; planDay([], date, v, at); if (at) dlg.close(); else draw(); };
  dlg.replaceChildren(head, ...(fixed.length ? [note('Appointments: ' + fixed.slice(0, 6).join(', ') + (fixed.length > 6 ? ` and ${fixed.length - 6} more` : ''))] : []), there, form, fresh, list, foot);
  draw(); dlg.showModal();
  if (!matchMedia('(max-width: 800px)').matches) words.focus(); else x.focus();      // on a phone the keyboard would cover the list
}
