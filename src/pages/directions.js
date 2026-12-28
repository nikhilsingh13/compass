// The "By goal" half of the Tasks page: boxes for directions, open one to see its goals, open a goal to see its tasks.
// A direction is where you are heading, a goal is a step towards it, tasks are the daily actions.
import { el, note, button, iconBtn, icon } from '../ui/dom.js';
import { addForm, inlineRename, ring } from '../ui/widgets.js';
import { row, pager, starFirst } from '../ui/lists.js';
import { activeTasks, activeGoals, activeDirections, setArchived } from '../core/archive.js';
import { refresh, currentPage } from '../core/router.js';
import { helper, onHelperChange } from '../connectors/helper.js';
import { millionLine } from '../connectors/helper-sources.js';
import { addTask, addDirection, addGoal, renameDirection, renameGoal, deleteDirection, deleteGoal } from '../core/model.js';

const NONE = 'none';                       // goals without a direction, or tasks without a goal
const at = { direction: null, goal: null };        // which box is open; remembered while the app is open
let showDone = false;
const visit = (direction, goal = null) => { at.direction = direction; at.goal = goal; showDone = false; refresh(); };
export const atTop = () => !at.direction && !at.goal;

onHelperChange(() => { if (helper.portfolio && currentPage() === 'tasks' && !document.querySelector('#view-tasks input:focus')) refresh(); });

const add = (map, key, done) => { const c = map.get(key) || { open: 0, done: 0 }; c[done ? 'done' : 'open']++; map.set(key, c); };
const sum = (list) => list.reduce((a, c) => ({ open: a.open + c.open, done: a.done + c.done }), { open: 0, done: 0 });
const directionOf = (g) => (activeDirections().some((d) => d.id === g.directionId) ? g.directionId : NONE);

// One box: a ring that fills as tasks get done, the name, and what is still open.
function tile(name, c, more, onOpen, extra) {
  const t = el('button', 'tile click goal'), words = el('div');
  t.type = 'button'; t.onclick = onOpen;
  words.append(el('div', 'name', name), el('div', 'src', [c.open || c.done ? `${c.open.toLocaleString('en')} open` : 'No tasks yet', more].filter(Boolean).join(' · ')));
  if (extra) words.append(el('div', 'src', extra));
  t.append(ring(c.done, c.open + c.done), words);
  return t;
}

// "‹ back", the name, and rename, archive and delete when there is something to change.
function heading(back, onBack, name, kind, onRename, onDelete, onArchive) {
  const head = el('div', 'goalhead'), label = el('h3', null, name);
  head.append(button('‹ ' + back, onBack, 'back'), label);
  if (!onRename) return head;
  const away = iconBtn('', `Archive ${kind}: keep it, out of sight`, onArchive); away.append(icon('archive'));
  head.append(iconBtn('✎', 'Rename ' + kind, () => inlineRename(label, name, onRename)), away, iconBtn('✕', 'Delete ' + kind, onDelete));
  return head;
}
const million = (root, name) => { const line = millionLine(name, helper.portfolio); if (line) root.append(note(line)); };

function drawGoal(root, g) {
  const d = g && activeDirections().find((x) => x.id === g.directionId), known = new Set(activeGoals().map((x) => x.id)), tasks = activeTasks().filter((t) => (g ? t.goalId === g.id : !known.has(t.goalId)));
  const open = tasks.filter((t) => !t.done).sort(starFirst), done = tasks.filter((t) => t.done).sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));
  const back = g ? directionOf(g) : null;
  root.append(heading(!g ? 'All' : d ? d.name : 'No direction yet', () => visit(back), g ? g.name : 'No goal yet', 'goal', g && ((v) => renameGoal(g, v)),
    g && (() => { if (confirm(`Delete the goal "${g.name}"? Its tasks stay, just without a goal.`)) { at.goal = null; deleteGoal(g); } }), () => { at.goal = null; setArchived(g, true); }));
  if (g) million(root, g.name);
  root.append(addForm('task-' + (g ? g.id : NONE), g ? 'Add a task to this goal, press Enter' : 'Add a task, press Enter', (v) => addTask(v, null, g ? g.id : null)));
  root.append(open.length ? pager(open, 10, (t) => row(t, true)) : note(done.length ? 'Nothing open here.' : 'No tasks yet.'));
  if (done.length) {
    const b = button(`${done.length.toLocaleString('en')} done ${showDone ? '▾' : '▸'}`, () => { showDone = !showDone; refresh(); }, 'back');
    b.setAttribute('aria-expanded', String(showDone)); root.append(b);
    if (showDone) root.append(pager(done, 10, (t) => row(t, true)));
  }
}

function drawDirection(root, id, counts) {
  const d = activeDirections().find((x) => x.id === id), goals = activeGoals().filter((g) => directionOf(g) === id), tiles = el('div', 'tiles');
  root.append(heading('All', () => visit(null), d ? d.name : 'No direction yet', 'direction', d && ((v) => renameDirection(d, v)),
    d && (() => { if (confirm(`Delete the direction "${d.name}"? Its goals and tasks stay, just ungrouped.`)) { at.direction = null; deleteDirection(d); } }), () => { at.direction = null; setArchived(d, true); }));
  if (d) million(root, d.name);
  const of = (g) => counts.get(g.id) || { open: 0, done: 0 };
  goals.sort((a, b) => of(b).open - of(a).open).forEach((g) => tiles.append(tile(g.name, of(g), '', () => visit(id, g.id), millionLine(g.name, helper.portfolio))));
  root.append(tiles);
  if (d) root.append(addForm('goal-' + d.id, 'New goal in this direction, press Enter', (v) => addGoal(d.id, v)));
}

export function drawGoals(root) {
  const counts = new Map(), known = new Set(activeGoals().map((g) => g.id));
  activeTasks().forEach((t) => add(counts, known.has(t.goalId) ? t.goalId : NONE, t.done));
  if (at.goal && at.goal !== NONE && !known.has(at.goal)) at.goal = null;                                    // deleted meanwhile
  if (at.direction && at.direction !== NONE && !activeDirections().some((d) => d.id === at.direction)) at.direction = at.goal = null;
  if (at.goal) { drawGoal(root, activeGoals().find((g) => g.id === at.goal)); return; }
  if (at.direction) { drawDirection(root, at.direction, counts); return; }
  const tiles = el('div', 'tiles');
  [...activeDirections(), { id: NONE, name: 'No direction yet' }].forEach((d) => {
    const goals = activeGoals().filter((g) => directionOf(g) === d.id);
    if (d.id === NONE && !goals.length) return;
    tiles.append(tile(d.name, sum(goals.map((g) => counts.get(g.id) || { open: 0, done: 0 })), `${goals.length} goal${goals.length === 1 ? '' : 's'}`, () => visit(d.id), millionLine(d.name, helper.portfolio)));
  });
  if (counts.has(NONE)) tiles.append(tile('No goal yet', counts.get(NONE), '', () => visit(null, NONE)));
  root.append(tiles, addForm('new-dir', 'New direction (long term), press Enter', (v) => addDirection(v)));
}
