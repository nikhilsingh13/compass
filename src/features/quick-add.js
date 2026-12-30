// The + in the corner. It turns, and two small buttons slide out of it: a to-do (with its day and goal), or the journal (Markdown).
// What you are writing in the journal survives closing it and a reload.
import { $, button, icon } from '../ui/dom.js';
import { clockBox } from '../ui/clock.js';
import { fillGoals, askNewGoal } from '../ui/edit-dialog.js';
import { readJSON, writeJSON } from '../core/storage.js';
import { state } from '../core/state.js';
import { addPlan, addEntry, updateEntry } from '../core/model.js';
import { markdown } from '../core/markdown.js';

const KEY = 'compass.mind';
export const LONGEST = 20000;                       // characters in one entry
let when = 'today', editing = null, before = '';

function draft() {                                  // earlier versions also kept an unfinished list of tasks here
  const d = readJSON(KEY, {}) || {}, items = Array.isArray(d.items) ? d.items.map((i) => '- ' + i.title).join('\n') : '';
  return items || (typeof d.text === 'string' ? d.text : '');
}

// ---------- the two buttons ----------
const isOut = () => $('add').classList.contains('out');
function slide(out) {
  $('add').classList.toggle('out', out); $('add-menu').inert = !out;
  $('btn-add').setAttribute('aria-expanded', String(out));
}
let ticked = null;
function finished(dialog) {                         // a quiet tick on the button instead of a message
  $(dialog).close(); $('btn-add').replaceChildren(icon('tick'));
  clearTimeout(ticked); ticked = setTimeout(() => $('btn-add').replaceChildren(icon('plus')), 1600);
}

// ---------- a to-do ----------
function pickDay(day) {
  when = day; $('q-at').hidden = day === 'later'; if (day === 'later') $('q-at').value = '';
  $('q-when').querySelectorAll('button').forEach((b) => { const on = b.dataset.when === day; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
}
function openTodo() { slide(false); fillGoals($('q-goal'), ''); $('quick').showModal(); $('q-title').focus(); }

// ---------- the journal ----------
function read(on) {
  $('q-text').hidden = on; $('q-read').hidden = !on; $('q-look').textContent = on ? 'Write' : 'Read';
  if (on) $('q-read').replaceChildren(markdown($('q-text').value));
}
export function writeEntry(entry = null) {          // null: a new one, starting from your draft
  slide(false);
  editing = entry ? entry.id : null;
  $('q-text').value = before = entry ? entry.note || '' : draft();
  $('write').showModal(); read(false); $('q-text').focus();
}

export function initQuickAdd() {
  clockBox($('q-at'));
  const text = $('q-text'), item = (name, label, onClick) => { const b = button('', onClick); b.append(icon(name), label); return b; };
  $('btn-add').append(icon('plus'));
  $('add-menu').append(item('pen', 'Journal', () => writeEntry()), item('tick', 'Add a to-do', openTodo));
  slide(false);
  $('btn-add').onclick = () => slide(!isOut());
  document.addEventListener('pointerdown', (e) => { if (isOut() && !$('add').contains(e.target)) slide(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOut()) { e.stopImmediatePropagation(); slide(false); $('btn-add').focus(); } }, true);

  [['today', 'Today'], ['tomorrow', 'Tomorrow'], ['later', 'Later']].forEach(([k, label]) => { const b = button(label, () => { pickDay(k); $('q-title').focus(); }); b.dataset.when = k; $('q-when').append(b); });
  pickDay(when);
  $('q-goal').onchange = () => askNewGoal($('q-goal'));
  $('q-todo').onsubmit = (e) => {
    e.preventDefault();
    const title = $('q-title').value.trim();
    if (!title) return;
    $('q-title').value = ''; finished('quick'); addPlan([{ title, when, at: $('q-at').value, goalId: $('q-goal').value || null }]); $('q-at').value = '';
  };

  text.maxLength = LONGEST;
  text.oninput = () => { if (!editing) writeJSON(KEY, { text: text.value }); };
  text.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('q-mind').requestSubmit(); };
  $('q-look').onclick = () => { read($('q-read').hidden); if ($('q-read').hidden) text.focus(); };
  $('q-mind').onsubmit = (e) => {
    e.preventDefault();
    const note = text.value.trim(), old = editing && state.journal.find((x) => x.id === editing);
    if (!note) return;
    finished('write');
    if (old) { if (old.note !== note) updateEntry(old.id, { note }); } else { writeJSON(KEY, { text: '' }); addEntry({ note }); }
    editing = null;
  };
  const sure = (id) => id !== 'write' || !editing || text.value === before || confirm('Close without saving your changes?');      // a new text is kept as a draft anyway
  ['quick', 'write'].forEach((id) => {
    const dlg = $(id), leave = () => { if (sure(id)) dlg.close(); };
    dlg.onclick = (e) => { if (e.target === dlg) leave(); };           // the dimmed page around it
    dlg.querySelector('.qclose').onclick = leave;
    dlg.oncancel = (e) => { if (!sure(id)) e.preventDefault(); };      // Escape
  });
}
