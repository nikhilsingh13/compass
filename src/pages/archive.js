// The archive at the bottom of the Tasks page: closed until you open it. Look inside a goal or a direction, or bring it back.
import { el, button, note } from '../ui/dom.js';
import { pager, goalPath } from '../ui/lists.js';
import { openEdit } from '../ui/edit-dialog.js';
import { state } from '../core/state.js';
import { archived, setArchived } from '../core/archive.js';

let open = false;
const inside = new Set();                          // what you opened; both are remembered while the app is open
const back = (x) => button('Bring back', () => setArchived(x, false), 'quiet');

function taskLine(t, own) {
  const li = el('li', t.done ? 'done' : null), name = button(t.title, () => openEdit(t.id), 't');
  li.append(name); if (own) li.append(back(t)); else if (t.done) li.append(el('span', 'k', 'done'));
  return li;
}
// A goal or a direction. Its tasks are only drawn when you open it.
function box(x, where, tasks) {
  const line = el('div', 'arch'), part = el('details'), head = el('summary'), n = tasks.length;
  head.append(el('span', 'name', x.name), el('span', 'k', [where, `${n.toLocaleString('en')} task${n === 1 ? '' : 's'}`].filter(Boolean).join(' · ')));
  part.append(head);
  const fill = () => { if (part.open && part.children.length === 1) part.append(n ? pager(tasks, 10, (t) => taskLine(t)) : note('No tasks in here.')); };
  part.open = inside.has(x.id); part.ontoggle = () => { part.open ? inside.add(x.id) : inside.delete(x.id); fill(); }; fill();
  line.append(part, back(x));
  return line;
}

export function drawArchive() {
  const { directions, goals, tasks } = archived(), n = directions.length + goals.length + tasks.length, all = el('details', 'archive');
  if (!n) return all;                              // nothing archived: nothing to see
  const head = el('summary', null, `Archive · ${n.toLocaleString('en')}`), of = (g) => state.tasks.filter((t) => t.goalId === g.id);
  all.open = open; all.ontoggle = () => { open = all.open; };
  all.append(head, ...directions.map((d) => box(d, 'direction', state.goals.filter((g) => g.directionId === d.id).flatMap(of))),
    ...goals.map((g) => box(g, state.directions.find((d) => d.id === g.directionId)?.name, of(g))));
  if (tasks.length) all.append(pager(tasks, 10, (t) => { const li = taskLine(t, true), path = goalPath(t); if (path) li.firstChild.title = path; return li; }));
  return all;
}
