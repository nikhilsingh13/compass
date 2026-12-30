// The "edit a task" pop-up. The HTML for it is in index.html; this file fills it and handles its buttons.
import { $ } from './dom.js';
import { clockBox } from './clock.js';
import { activeGoals, activeDirections, setArchived } from '../core/archive.js';
import { byId, goalById, directionById, createGoal, updateTask, deleteTask, setNotes } from '../core/model.js';
import { markdown, tick } from '../core/markdown.js';
import { todayStr } from '../core/dates.js';
import { cleanRule, describe, weekdayOf } from '../core/repeat.js';
import { LENGTH, BEFORE } from '../core/blocks.js';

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

// Notes are Markdown. With something in them you first see them readable, and can tick the boxes; "Edit" or a press on the text shows what you typed.
function showNotes(read) {
  const text = $('e-notes'), box = $('e-read');
  box.hidden = !read; text.hidden = read; $('e-box').hidden = read;
  $('e-write').hidden = !read && !text.value.trim(); $('e-write').textContent = read ? 'Edit' : 'Read';
  if (!read) return;
  box.replaceChildren(markdown(text.value, (line, on) => {
    const t = byId(editingId), saved = t && (t.notes || '') === text.value;
    text.value = tick(text.value, line, on);
    if (saved) setNotes(t, text.value);                   // a tick counts at once; words you are still changing wait for Save
    showNotes(true);
  }));
}
// "- [ ] " on a new line where you are typing, or in front of the line you are on when that is still empty.
function addBox() {
  const text = $('e-notes'), at = text.selectionEnd, before = text.value.slice(0, at), fresh = !before || before.endsWith('\n');
  text.setRangeText((fresh ? '' : '\n') + '- [ ] ', at, at, 'end'); text.focus(); text.oninput();
}

// A time makes it a block in the calendar. Length and reminder only show with a time.
const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240];
const long = (n) => (n < 60 ? `${n} min` : [Math.floor(n / 60) + ' h', n % 60 && `${n % 60} min`].filter(Boolean).join(' '));
function fillBlock(t) {
  const now = t.minutes || LENGTH;
  $('e-at').value = t.at || ''; $('e-remind').checked = !!t.remind;
  $('e-minutes').replaceChildren(...[...new Set([...LENGTHS, now])].sort((a, b) => a - b).map((n) => new Option(long(n), n)));
  $('e-minutes').value = now; showBlock();
}
function showBlock() { const on = !!$('e-at').value; $('e-long').hidden = $('e-bell').hidden = !on; if (on && !$('e-due').value) $('e-due').value = todayStr(); }

export function openEdit(id) {
  const t = byId(id); if (!t) return;
  editingId = id;
  $('e-title').value = t.title; $('e-due').value = t.due || ''; fillBlock(t);
  $('e-notes').value = t.notes || ''; $('e-done').checked = t.done; $('e-anchor').checked = !!t.anchor;
  fillGoals($('e-goal'), t.goalId || ''); fillRepeat(t.repeat); $('e-archive').textContent = t.archived ? 'Bring back' : 'Archive'; showNotes(!!(t.notes || '').trim());
  dlg.showModal();
}

// The goal menu, also used by the + in the corner.
export function fillGoals(sel, selected) {
  sel.replaceChildren(new Option('(no goal)', ''));
  const now = goalById(selected), goals = activeGoals();
  (now && !goals.includes(now) ? [now, ...goals] : goals).forEach((g) => {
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
  const known = activeDirections().map((d) => d.name).join(', ') || 'none yet';
  const dname = (prompt(`Which direction is it part of?\nExisting: ${known}`) || '').trim();
  fillGoals(sel, createGoal(name, dname).id);
}

export function initEditDialog() {
  $('e-repeat').onchange = () => { $('e-every').hidden = $('e-repeat').value !== 'every'; };
  clockBox($('e-at')).onchange = showBlock;
  $('e-due').onchange = () => { if (!$('e-due').value) { $('e-at').value = ''; showBlock(); } };
  $('e-goal').onchange = () => askNewGoal($('e-goal'));
  $('e-write').onclick = () => { const read = $('e-read').hidden; showNotes(read); if (!read) $('e-notes').focus(); };
  $('e-read').onclick = (e) => {                          // the words next to a box tick it too
    if (e.target.closest('a, input')) return;
    const item = e.target.closest('li.check');
    if (item) item.querySelector('input').click(); else { showNotes(false); $('e-notes').focus(); }
  };
  $('e-box').onclick = addBox;
  $('e-notes').oninput = () => { $('e-write').hidden = !$('e-notes').value.trim(); };
  // Enter on a line with a box starts the next box; on an empty one it ends the list.
  $('e-notes').onbeforeinput = (e) => {
    if (e.inputType !== 'insertLineBreak' && e.inputType !== 'insertParagraph') return;
    const text = e.target, at = text.selectionStart, from = text.value.lastIndexOf('\n', at - 1) + 1, m = /^(\s*[-*+] )\[[ xX]\] (.*)$/.exec(text.value.slice(from, at));
    if (!m || at !== text.selectionEnd) return;
    e.preventDefault();
    if (m[2]) text.setRangeText(`\n${m[1]}[ ] `, at, at, 'end'); else text.setRangeText('', from, at, 'end');
  };
  $('e-cancel').onclick = () => dlg.close();
  $('e-today').onclick = () => { $('e-due').value = todayStr(); };
  $('e-archive').onclick = () => { const t = byId(editingId); if (t) setArchived(t, !t.archived); dlg.close(); };
  $('e-delete').onclick = () => {
    if (!confirm('Delete this task?')) return;
    deleteTask(editingId);
    dlg.close();
  };
  $('edit-form').onsubmit = () => {
    const t = byId(editingId); if (!t) return;
    const goal = $('e-goal').value;
    updateTask(t, {
      title: $('e-title').value, due: $('e-due').value, notes: $('e-notes').value, done: $('e-done').checked, anchor: $('e-anchor').checked,
      at: $('e-at').value || null, minutes: Number($('e-minutes').value), remind: $('e-remind').checked ? BEFORE : null,
      goalId: goal !== '__new' ? goal : null, repeat: repeatFromForm(),
    });
  };
}
