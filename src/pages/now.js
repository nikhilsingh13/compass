// The Now page: the time, the next task, and today's plan.
import { el, button } from '../ui/dom.js';
import { addForm } from '../ui/widgets.js';
import { buildTree, pager, newestFirst, starFirst, starButton } from '../ui/lists.js';
import { openEdit } from '../ui/edit-dialog.js';
import { state } from '../core/state.js';
import { addTask, moveTask } from '../core/model.js';
import { settings } from '../core/settings.js';
import { todayStr, timeStr } from '../core/dates.js';
import { focusOn, stopFocus, focusStatus, onFocusChange } from '../features/focus/timer.js';

export const wide = true;

export function render(root) {
  const today = todayStr();
  const plan = state.tasks.filter((t) => t.due && (t.due < today ? !t.done : t.due === today));
  const done = plan.filter((t) => t.done).length;
  const open = plan.filter((t) => !t.done).sort((a, b) => starFirst(a, b) || a.due.localeCompare(b.due));

  // The island: the day at a glance
  const island = el('div', 'island'), clock = el('div', 'isl-time'), big = el('div', 'big', timeStr());
  big.id = 'now-time';
  clock.append(big, el('div', 'muted', new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })));
  island.append(clock);
  if (settings.now.next) {
    const box = el('div', 'next');
    box.id = 'now-next';
    drawNext(box, open, plan.length);
    island.append(box);
  }

  // Today's plan
  const card = el('div', 'card'), head = el('div', 'head'), ring = el('div', 'ring');
  ring.style.background = `conic-gradient(var(--accent) ${plan.length ? (done / plan.length) * 360 : 0}deg, var(--line) 0)`;
  ring.append(el('span', null, `${done}/${plan.length}`));
  head.append(el('span', 'name', 'Today\'s plan'), ring);
  card.append(head, addForm('today-add', 'Add a task for today, press Enter', (v) => addTask(v, today)), buildTree(plan, null, true));

  const pool = state.tasks.filter((t) => !t.done && !t.due);
  if (pool.length) {
    card.append(el('h3', null, 'Pick from your tasks'));
    card.append(pager(pool.slice().sort((a, b) => starFirst(a, b) || newestFirst(a, b)), 5, (t) => {
      const li = el('li'), title = el('span', 't', t.title);
      title.onclick = () => openEdit(t.id);
      li.append(title, starButton(t), button('Add to today', () => moveTask(t, today)));
      return li;
    }));
  }
  root.append(island, card);
}

// "Next up": the task being focused on (with minutes so far and Stop), else the first open task of today.
function drawNext(box, open, planned) {
  const f = focusStatus(), next = state.tasks.find((t) => t.id === f.task && !t.done && (f.focusing || f.paused)) || open[0];
  box.replaceChildren();
  if (!next) { box.append(el('span', 'k', planned ? 'Everything planned is done. Nice.' : 'Nothing planned yet. Add what you intend to do today.')); return; }
  const mine = next.id === f.task;
  if (mine && f.focusing) box.append(el('span', 'k', 'Focusing'), el('span', 'nt', next.title), el('span', 'muted', `${f.minutes} min`), button('Stop', stopFocus));
  else if (mine && f.paused) box.append(el('span', 'k', 'Paused'), el('span', 'nt', next.title), el('span', 'muted', `${f.minutes} min`), button('Resume', () => focusOn(next.id), 'primary'), button('Stop', stopFocus));
  else box.append(el('span', 'k', 'Next up'), el('span', 'nt', next.title), button('Focus on this', () => focusOn(next.id), 'primary'));
}
// When the timer starts, stops or another minute passes, redraw only the "Next up" box (not the whole page).
onFocusChange(() => {
  const box = document.getElementById('now-next');
  if (!box) return;
  const today = todayStr();
  const open = state.tasks.filter((t) => t.due && !t.done && t.due <= today).sort((a, b) => starFirst(a, b) || a.due.localeCompare(b.due));
  drawNext(box, open, state.tasks.some((t) => t.due === today) || open.length);
});

// Keep the big clock ticking while the Now page is showing.
export function initNowClock() {
  setInterval(() => { const e = document.getElementById('now-time'); if (e) e.textContent = timeStr(); }, 10000);
}
