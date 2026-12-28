// Ways to show lots of tasks: one task row, a pager for long lists, and the Direction > Goal > Task tree.
import { el, button } from './dom.js';
import { openEdit } from './edit-dialog.js';
import { markDone, toggleStar, moveTask, goalById, directionById } from '../core/model.js';
import { todayStr, shortDate } from '../core/dates.js';
import { describe } from '../core/repeat.js';
import { blockText } from '../core/blocks.js';

// Sorting: starred tasks first. Sorting is stable, so the existing order is kept inside each group.
export const starFirst = (a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0);

// The star toggle shown on a task row.
export function starButton(t) {
  const b = button(t.starred ? '★' : '☆', () => toggleStar(t), t.starred ? 'star on' : 'star');
  b.setAttribute('aria-pressed', String(!!t.starred));
  b.setAttribute('aria-label', t.starred ? 'Remove star' : 'Star this task');
  return b;
}

// A date you can press to pick another one. The browser's own calendar opens; "Clear" there takes the date away.
export function dateButton(t, label, cls) {
  const box = el('span', cls), pick = el('input');
  pick.type = 'date'; pick.value = t.due || ''; pick.tabIndex = -1; pick.setAttribute('aria-hidden', 'true');
  pick.onchange = () => { if (pick.value || !t.repeat) moveTask(t, pick.value || null); };      // a repeating task always has a date
  const b = button(label, () => { try { pick.showPicker(); } catch { openEdit(t.id); } }, 'date');
  b.title = 'Change the date'; box.append(b, pick);
  return box;
}

// "Direction › Goal" of a task, or '' without a goal.
export function goalPath(t) {
  const g = goalById(t.goalId), d = g && directionById(g.directionId);
  return g ? (d ? d.name + ' › ' : '') + g.name : '';
}

// One task as a list item: checkbox, title (click to edit), a star, and optionally its due date (click to change).
export function row(t, showDate) {
  const li = el('li'), today = todayStr();
  if (t.due && t.due < today && !t.done) li.classList.add('overdue');
  const cb = document.createElement('input');
  cb.type = 'checkbox'; cb.checked = t.done;
  cb.onchange = () => markDone(t, cb.checked);
  const title = el('span', 't', t.title);
  title.onclick = () => openEdit(t.id);
  li.append(cb, title);
  if (t.at) { const at = el('span', 'at', t.at); at.title = blockText(t); li.append(at); }
  if (t.repeat) { const r = el('span', 'rep', '↻'); r.title = describe(t.repeat); li.append(r); }
  li.append(starButton(t));
  if (showDate && t.due) li.append(dateButton(t, (t.due < today && !t.done ? 'overdue ' : '') + shortDate(t.due), 'd'));
  return li;
}

// Long lists are shown a page at a time. draw(item) returns the <li> for one item.
export function pager(items, size, draw) {
  const box = el('div'), ul = el('ul', 'tasks'), nav = el('div', 'pager'), label = el('span');
  let page = 0;
  const pages = Math.max(1, Math.ceil(items.length / size));
  const prev = button('‹ Prev', () => { page--; show(); });
  const next = button('Next ›', () => { page++; show(); });
  function show() {
    ul.replaceChildren(...items.slice(page * size, page * size + size).map(draw));
    label.textContent = `${page * size + 1}–${Math.min(items.length, page * size + size)} of ${items.length}`;
    prev.disabled = page === 0; next.disabled = page >= pages - 1;
  }
  nav.append(prev, label, next); box.append(ul);
  if (pages > 1) box.append(nav);
  show();
  return box;
}

// A heading you can fold away; its count stays visible as a peek. Fold state is kept while the page is open.
const folded = new Set();
function foldable(cls, name, count, key, body) {
  const box = el('div', 'fold'), chev = el('span', 'chev');
  const head = button('', () => { folded.has(key) ? folded.delete(key) : folded.add(key); show(); }, cls);
  head.append(chev, el('span', null, name), el('span', 'count', count));
  function show() {
    const f = folded.has(key);
    box.classList.toggle('folded', f); chev.textContent = f ? '▸' : '▾'; head.setAttribute('aria-expanded', String(!f));
  }
  show(); box.append(head, body);
  return box;
}

// Direction > Goal > Task, built from a flat list of tasks. afterRow(li, task) lets the caller tweak each row.
export function buildTree(list, afterRow, showDate) {
  const tree = el('div', 'tree'), groups = new Map();
  list.slice().sort(starFirst).forEach((t) => {
    const g = goalById(t.goalId), d = g && directionById(g.directionId);
    const dk = d ? d.id : '', gk = g ? g.id : '';
    if (!groups.has(dk)) groups.set(dk, { name: d ? d.name : '', goals: new Map() });
    const dg = groups.get(dk);
    if (!dg.goals.has(gk)) dg.goals.set(gk, { name: g ? g.name : '', items: [] });
    dg.goals.get(gk).items.push(t);
  });
  [...groups.entries()].sort(([, a], [, b]) => (a.name || '￿').localeCompare(b.name || '￿')).forEach(([dk, dg]) => {
    const body = el('div'); let total = 0;
    dg.goals.forEach((gg, gk) => {
      const ul = el('ul', 'tasks');
      gg.items.forEach((t) => { const li = row(t, showDate); if (afterRow) afterRow(li, t); ul.append(li); });
      total += gg.items.length;
      body.append(gg.name ? foldable('goal', gg.name, gg.items.length, `g${dk}/${gk}`, ul) : ul);
    });
    tree.append(dg.name ? foldable('dir', dg.name, total, 'd' + dk, body) : body);
  });
  return tree;
}
