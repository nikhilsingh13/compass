// The "edit a task" pop-up. The HTML for it is in index.html; this file fills it and handles its buttons.
import { $ } from './dom.js';
import { state } from '../core/state.js';
import { byId, directionById, createGoal, updateTask, deleteTask } from '../core/model.js';
import { todayStr } from '../core/dates.js';
import { cleanRule, describe, weekdayOf } from '../core/repeat.js';

const dlg = $('edit');
let editingId = null;
export const isEditOpen = () => dlg.open;

// The Repeat menu offers a few common rules. A rule it does not offer (made elsewhere) is kept as it is.
const PRESETS = [['', 'Does not repeat'], ['daily', 'Every day'], ['weekdays', 'Weekdays (Mon to Fri)'], ['weekly', 'Every week, same weekday'], ['monthly', 'Every month'], ['every', 'Every N days…']];
let keptRule = null;

function fillRepeat(rule) {
  const sel = $('e-repeat'), every = $('e-every');
  sel.replaceChildren(...PRESETS.map(([v, label]) => new Option(label, v)));
  keptRule = null; every.hidden = true;
  rule = cleanRule(rule);
  if (!rule) sel.value = '';
  else if (rule === 'daily') sel.value = rule;
  else if (rule === 'monthly' || rule.startsWith('monthly:')) sel.value = 'monthly';
  else if (rule === 'weekly:1,2,3,4,5') sel.value = 'weekdays';
  else if (/^weekly:\d$/.test(rule)) sel.value = 'weekly';
  else if (rule.startsWith('every:')) { sel.value = 'every'; every.value = rule.slice(6); every.hidden = false; }
  else { keptRule = rule; sel.append(new Option(describe(rule), '__keep')); sel.value = '__keep'; }
}

function repeatFromForm() {
  const v = $('e-repeat').value;
  if (v === 'weekdays') return 'weekly:1,2,3,4,5';
  if (v === 'weekly') return 'weekly:' + weekdayOf($('e-due').value || todayStr());
  if (v === 'monthly') return 'monthly:' + Number(($('e-due').value || todayStr()).slice(8));
  if (v === 'every') return 'every:' + Math.max(1, Math.min(999, Math.round(Number($('e-every').value) || 1)));
  if (v === '__keep') return keptRule;
  return v || null;
}

export function openEdit(id) {
  const t = byId(id); if (!t) return;
  editingId = id;
  $('e-title').value = t.title; $('e-due').value = t.due || '';
  $('e-notes').value = t.notes || ''; $('e-done').checked = t.done;
  fillGoals($('e-goal'), t.goalId || ''); fillRepeat(t.repeat);
  dlg.showModal();
}

// The goal menu, also used by the + in the corner.
export function fillGoals(sel, selected) {
  sel.replaceChildren(new Option('(no goal)', ''));
  state.goals.forEach((g) => {
    const d = directionById(g.directionId);
    sel.append(new Option((d ? d.name + ' › ' : '') + g.name, g.id));
  });
  sel.append(new Option('+ New goal…', '__new'));
  sel.value = selected;
}
export function askNewGoal(sel) {
  if (sel.value !== '__new') return;
  const name = (prompt('Name of the new goal:') || '').trim();
  if (!name) { fillGoals(sel, ''); return; }
  const known = state.directions.map((d) => d.name).join(', ') || 'none yet';
  const dname = (prompt(`Which direction is it part of?\nExisting: ${known}`) || '').trim();
  fillGoals(sel, createGoal(name, dname).id);
}

export function initEditDialog() {
  $('e-repeat').onchange = () => { $('e-every').hidden = $('e-repeat').value !== 'every'; };
  $('e-goal').onchange = () => askNewGoal($('e-goal'));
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
      goalId: goal !== '__new' ? goal : null, repeat: repeatFromForm(),
    });
  };
}
