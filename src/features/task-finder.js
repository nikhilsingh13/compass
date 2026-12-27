// "Find tasks in this": turns a journal entry into an ordered list of tasks. You correct it first; nothing is added before you say so.
import { el, button, iconBtn, note, input } from '../ui/dom.js';
import { addPlan } from '../core/model.js';
import { refresh } from '../core/router.js';
import { plain } from '../core/markdown.js';
import { makePlan } from '../connectors/helper.js';

const found = new Map();                 // entry id -> { busy, items, said }; kept while the app is open

function check(box, f) {
  box.append(note('Most important first. Change anything, then add it.'));
  const ul = el('ul', 'tasks'), row = el('div', 'actions');
  f.items.forEach((it, i) => {
    const li = el('li'), title = input('text', { value: it.title }), when = el('select');
    title.setAttribute('aria-label', 'Task'); title.oninput = () => { it.title = title.value; };
    when.setAttribute('aria-label', 'When');
    when.append(new Option('Today', 'today'), new Option('Tomorrow', 'tomorrow'), new Option('Later', 'later')); when.value = it.when;
    when.onchange = () => { it.when = when.value; };
    const up = iconBtn('↑', 'Move up', () => { f.items.splice(i - 1, 0, ...f.items.splice(i, 1)); refresh(); });
    up.disabled = i === 0;
    li.append(title, when, up, iconBtn('✕', 'Remove', () => { f.items.splice(i, 1); if (!f.items.length) f.items = null; refresh(); }));
    ul.append(li);
  });
  row.append(button('Add these', () => { const list = f.items; f.items = null; f.said = 'Added to your tasks.'; addPlan(list); }, 'primary'), button('Never mind', () => { f.items = null; refresh(); }));
  box.append(ul, row);
}

export function taskFinder(entry) {
  const box = el('div', 'mind'), f = found.get(entry.id) || {};
  found.set(entry.id, f);
  if (f.items) { check(box, f); return box; }
  const b = button(f.busy ? 'Looking…' : 'Find tasks in this', async () => {
    f.busy = true; f.said = ''; refresh();
    const items = await makePlan(plain(entry.note).slice(0, 2500));
    f.busy = false; f.items = items.length ? items : null; f.said = items.length ? '' : 'No tasks found.';
    refresh();
  });
  b.disabled = !!f.busy; box.append(b);
  if (f.said) box.append(note(f.said));
  return box;
}
