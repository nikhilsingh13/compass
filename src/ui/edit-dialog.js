// The "edit a task" pop-up. The HTML for it is in index.html; this file fills it and handles its buttons.
import { $ } from './dom.js';
import { state } from '../core/state.js';
import { byId, directionById, createGoal, updateTask, deleteTask } from '../core/model.js';
import { todayStr } from '../core/dates.js';

const dlg = $('edit');
let editingId = null;
export const isEditOpen = () => dlg.open;

export function openEdit(id) {
  const t = byId(id); if (!t) return;
  editingId = id;
  $('e-title').value = t.title; $('e-due').value = t.due || '';
  $('e-notes').value = t.notes || ''; $('e-done').checked = t.done;
  fillGoalSelect(t.goalId || '');
  dlg.showModal();
}

function fillGoalSelect(selected) {
  const sel = $('e-goal');
  sel.replaceChildren(new Option('(no goal)', ''));
  state.goals.forEach((g) => {
    const d = directionById(g.directionId);
    sel.append(new Option((d ? d.name + ' › ' : '') + g.name, g.id));
  });
  sel.append(new Option('+ New goal…', '__new'));
  sel.value = selected;
}

export function initEditDialog() {
  $('e-goal').onchange = () => {
    if ($('e-goal').value !== '__new') return;
    const name = (prompt('Name of the new goal (medium term, e.g. "Exit EPF"):') || '').trim();
    if (!name) return fillGoalSelect('');
    const known = state.directions.map((d) => d.name).join(', ') || 'none yet';
    const dname = (prompt(`Which direction is it part of? (long term, e.g. "Financial freedom")\nExisting: ${known}`) || '').trim();
    fillGoalSelect(createGoal(name, dname).id);
  };
  $('e-cancel').onclick = () => dlg.close();
  $('e-today').onclick = () => { $('e-due').value = todayStr(); };
  $('e-delete').onclick = () => {
    if (!confirm('Delete this task?')) return;
    deleteTask(editingId);
    dlg.close();
  };
  $('edit-form').onsubmit = () => {
    const t = byId(editingId); if (!t) return;
    const goal = $('e-goal').value;
    updateTask(t, {
      title: $('e-title').value, due: $('e-due').value, notes: $('e-notes').value, done: $('e-done').checked,
      goalId: goal !== '__new' ? goal : null,
    });
  };
}
