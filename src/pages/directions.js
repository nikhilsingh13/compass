// Directions & goals: where you are heading (direction), the steps towards it (goals), and their tasks.
import { el, note, button, iconBtn } from '../ui/dom.js';
import { addForm, inlineRename, progress } from '../ui/widgets.js';
import { row, starFirst } from '../ui/lists.js';
import { state } from '../core/state.js';
import { refresh } from '../core/router.js';
import { addTask, addDirection, addGoal, renameDirection, renameGoal, deleteDirection, deleteGoal } from '../core/model.js';

function confirmDeleteDirection(d) {
  if (confirm(`Delete the direction "${d.name}"? Its goals and tasks stay, just ungrouped.`)) deleteDirection(d);
}
function confirmDeleteGoal(g) {
  if (confirm(`Delete the goal "${g.name}"? Its tasks stay, just without a goal.`)) deleteGoal(g);
}

// Everything starts folded. What you have opened stays open while the app is open.
const open = new Set();
const toggle = (key) => { open.has(key) ? open.delete(key) : open.add(key); refresh(); };

// A name with a fold arrow, and ✎ rename and ✕ delete buttons (no rename or delete when there is nothing to change).
function heading(name, kind, onRename, onDelete, key) {
  const head = el('div', 'head'), label = el('span', 'name', name);
  if (key) {
    const isOpen = open.has(key), arrow = button(isOpen ? '▾' : '▸', () => toggle(key), 'fold-toggle');
    arrow.setAttribute('aria-expanded', String(isOpen)); arrow.setAttribute('aria-label', `${isOpen ? 'Fold' : 'Open'} ${kind} ${name}`);
    label.onclick = () => toggle(key); label.style.cursor = 'pointer';
    head.append(arrow);
  }
  head.append(label);
  if (onRename) head.append(iconBtn('✎', 'Rename ' + kind, () => inlineRename(label, name, onRename)), iconBtn('✕', 'Delete ' + kind, onDelete));
  return head;
}

function goalBlock(g) {
  const key = 'g' + g.id, box = el('div', 'goalblock'), tasks = state.tasks.filter((t) => t.goalId === g.id);
  box.append(heading(g.name, 'goal', (v) => renameGoal(g, v), () => confirmDeleteGoal(g), key),
    progress(tasks.filter((t) => t.done).length, tasks.length));
  if (!open.has(key)) return box;      // folded: no task rows are built at all
  const ul = el('ul', 'tasks');
  tasks.sort((a, b) => Number(a.done) - Number(b.done) || starFirst(a, b)).forEach((t) => ul.append(row(t, true)));
  box.append(ul, addForm('task-' + g.id, 'Add a task to this goal, press Enter', (v) => addTask(v, null, g.id)));
  return box;
}

// d is null for the card that holds goals with no direction.
function directionCard(d, goals) {
  const card = el('div', 'card'), ids = new Set(goals.map((g) => g.id)), tasks = state.tasks.filter((t) => ids.has(t.goalId));
  const key = 'd' + (d ? d.id : '');
  card.append(d ? heading(d.name, 'direction', (v) => renameDirection(d, v), () => confirmDeleteDirection(d), key) : heading('No direction yet', 'group', null, null, key),
    progress(tasks.filter((t) => t.done).length, tasks.length));
  if (!open.has(key)) { card.append(note(`${goals.length} goal(s)`)); return card; }
  goals.forEach((g) => card.append(goalBlock(g)));
  if (d) card.append(addForm('goal-' + d.id, 'New goal in this direction, press Enter', (v) => { const g = addGoal(d.id, v); open.add('g' + g.id); refresh(); }));
  return card;
}

export function render(root) {
  root.append(el('h2', 'page-title', 'Directions & goals'),
    note('A direction is where you are heading, a goal is a step towards it, and tasks are the daily actions.'),
    addForm('new-dir', 'New direction (long term), press Enter', (v) => { const d = addDirection(v); open.add('d' + d.id); refresh(); }));
  state.directions.forEach((d) => root.append(directionCard(d, state.goals.filter((g) => g.directionId === d.id))));
  const orphans = state.goals.filter((g) => !state.directions.some((d) => d.id === g.directionId));
  if (orphans.length) root.append(directionCard(null, orphans));
  const loose = state.tasks.filter((t) => !t.done && !state.goals.some((g) => g.id === t.goalId)).length;
  root.append(note(`${loose} open task(s) have no goal yet. Find them under All tasks.`));
}
