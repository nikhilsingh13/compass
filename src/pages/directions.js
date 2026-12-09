// Directions & goals: where you are heading (direction), the steps towards it (goals), and their tasks.
import { el, note, iconBtn } from '../ui/dom.js';
import { addForm, inlineRename, progress } from '../ui/widgets.js';
import { row } from '../ui/lists.js';
import { state } from '../core/state.js';
import { addTask, addDirection, addGoal, renameDirection, renameGoal, deleteDirection, deleteGoal } from '../core/model.js';

function confirmDeleteDirection(d) {
  if (confirm(`Delete the direction "${d.name}"? Its goals and tasks stay, just ungrouped.`)) deleteDirection(d);
}
function confirmDeleteGoal(g) {
  if (confirm(`Delete the goal "${g.name}"? Its tasks stay, just without a goal.`)) deleteGoal(g);
}

// A name with ✎ rename and ✕ delete buttons (no buttons when there is nothing to rename or delete).
function heading(name, kind, onRename, onDelete) {
  const head = el('div', 'head'), label = el('span', 'name', name);
  head.append(label);
  if (onRename) head.append(iconBtn('✎', 'Rename ' + kind, () => inlineRename(label, name, onRename)), iconBtn('✕', 'Delete ' + kind, onDelete));
  return head;
}

function goalBlock(g) {
  const box = el('div', 'goalblock'), tasks = state.tasks.filter((t) => t.goalId === g.id), ul = el('ul', 'tasks');
  tasks.sort((a, b) => Number(a.done) - Number(b.done)).forEach((t) => ul.append(row(t, true)));
  box.append(heading(g.name, 'goal', (v) => renameGoal(g, v), () => confirmDeleteGoal(g)),
    progress(tasks.filter((t) => t.done).length, tasks.length), ul,
    addForm('task-' + g.id, 'Add a task to this goal, press Enter', (v) => addTask(v, null, g.id)));
  return box;
}

// d is null for the card that holds goals with no direction.
function directionCard(d, goals) {
  const card = el('div', 'card'), ids = new Set(goals.map((g) => g.id)), tasks = state.tasks.filter((t) => ids.has(t.goalId));
  card.append(d ? heading(d.name, 'direction', (v) => renameDirection(d, v), () => confirmDeleteDirection(d)) : heading('No direction yet'),
    progress(tasks.filter((t) => t.done).length, tasks.length));
  goals.forEach((g) => card.append(goalBlock(g)));
  if (d) card.append(addForm('goal-' + d.id, 'New goal in this direction, press Enter', (v) => addGoal(d.id, v)));
  return card;
}

export function render(root) {
  root.append(el('h2', 'page-title', 'Directions & goals'),
    note('A direction is where you are heading. A goal is a step towards it. Tasks are the daily actions.'),
    addForm('new-dir', 'New direction (long term), press Enter', addDirection));
  state.directions.forEach((d) => root.append(directionCard(d, state.goals.filter((g) => g.directionId === d.id))));
  const orphans = state.goals.filter((g) => !state.directions.some((d) => d.id === g.directionId));
  if (orphans.length) root.append(directionCard(null, orphans));
  const loose = state.tasks.filter((t) => !t.done && !state.goals.some((g) => g.id === t.goalId)).length;
  root.append(note(`${loose} open task(s) have no goal yet. Find them under All tasks.`));
}
