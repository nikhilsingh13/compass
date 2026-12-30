// The little count badge on each calendar day ("2/5", or "-" when nothing is planned) and the pop-up list it opens.
import { $, el, button } from '../../ui/dom.js';
import { buildTree } from '../../ui/lists.js';
import { openEdit } from '../../ui/edit-dialog.js';
import { addTask, tasksOn } from '../../core/model.js';
import { todayStr } from '../../core/dates.js';
import { openPlan } from './plan-day.js';
import { aroundLines } from './layers.js';
import { nameOf, timesOf, minutesOf, heartOf } from '../../core/workouts.js';

const pop = $('pop');
let opened = '', popState = null, hideTimer = null;       // popState: { date, pinned } while open

export function updateBadges() {
  document.querySelectorAll('.fc-daygrid-day[data-date]').forEach((cell) => {
    const date = cell.dataset.date, list = tasksOn(date);
    let b = cell.querySelector('.badge');
    if (!b) {
      const top = cell.querySelector('.fc-daygrid-day-top');
      if (!top) return;
      b = button('', null, 'badge');
      b.addEventListener('click', (e) => { e.stopPropagation(); showPop(b, b.dataset.date, true); });
      top.prepend(b);
    }
    b.dataset.date = date;
    const done = list.filter((t) => t.done).length;
    b.textContent = list.length ? `${done}/${list.length}` : '-';
    b.classList.toggle('empty', !list.length);
    b.title = list.length ? `${done} of ${list.length} task(s) done. Click to see them` : 'Nothing planned. Click to add';
  });
}

export function hidePop() { pop.hidden = true; pop.classList.remove('tall'); popState = null; opened = ''; }
// Pressing the same thing again closes it.
function again(what) { if (!pop.hidden && opened === what) { hidePop(); return true; } opened = what; return false; }
function scheduleHide() {
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => { if (popState && !popState.pinned) hidePop(); }, 250);
}

export function showPop(anchor, date, pinned) {
  clearTimeout(hideTimer);
  popState = { date, pinned }; opened = ''; pop.classList.remove('tall');
  const title = el('h4', null, new Date(date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }));
  const tree = buildTree(tasksOn(date), (li, t) => { li.querySelector('span.t').onclick = () => { hidePop(); openEdit(t.id); }; });
  const form = el('form', 'add'), inp = el('input');
  inp.placeholder = 'Add a task for this day, press Enter'; inp.setAttribute('aria-label', 'Add a task for this day');
  form.append(inp);
  form.onsubmit = (e) => { e.preventDefault(); addTask(inp.value, date); };
  if (!tasksOn(date).length) tree.append(el('p', 'empty', 'Nothing planned.'));
  pop.replaceChildren(title, ...aroundLines(date).map((a) => el('p', 'outside', a)), tree, form);
  if (date >= todayStr()) pop.append(button('Choose from your tasks', () => { hidePop(); openPlan(date); }, 'quiet'));
  setTimeout(() => inp.focus(), 0);
  put(anchor);
}
function put(anchor) {
  pop.hidden = false;
  const r = anchor.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(r.left, innerWidth - 276)) + 'px';
  const below = r.bottom + 6;
  pop.style.top = (below + pop.offsetHeight > innerHeight ? Math.max(8, r.top - pop.offsetHeight - 6) : below) + 'px';
}

// One workout or meditation: what your watch or phone knows about it.
export function showWorkout(anchor, w, booked) {
  if (again(w.id)) return;
  pop.classList.remove('tall');
  clearTimeout(hideTimer); popState = null;
  const facts = el('dl', 'facts'), fact = (k, v) => { if (v) facts.append(el('dt', null, k), el('dd', null, v)); };
  if (booked) fact('Kind', nameOf(w));
  fact('Day', new Date(w.date + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }));
  fact('Time', timesOf(w)); fact('Length', `${minutesOf(w)} min`); fact('Heart rate', heartOf(w));
  pop.replaceChildren(el('h4', null, booked || nameOf(w)), facts, el('p', 'empty', w.id.startsWith('garmin-') ? 'From your Garmin watch' : 'From an app on your phone'));
  put(anchor);
}

export function showPanel(anchor, parts, what = 'panel') { if (again(what)) return; clearTimeout(hideTimer); popState = null; pop.replaceChildren(...parts); pop.classList.add('tall'); put(anchor); pop.scrollTop = 0; }

// The page redraws after every change. Close the pop-up first, and call the returned function after to put it back.
export function suspendPopover() {
  if (opened) return () => {};                             // the list of calendars and a workout stay as they are
  const was = popState;
  hidePop();
  return () => {
    if (!was) return;
    setTimeout(() => {
      const cell = document.querySelector(`.fc-daygrid-day[data-date="${was.date}"]`);
      const anchor = cell && (cell.querySelector('.badge') || cell);
      if (anchor) showPop(anchor, was.date, was.pinned);
    }, 60);
  };
}

export function initDayPopover() {
  pop.addEventListener('mouseenter', () => clearTimeout(hideTimer));
  pop.addEventListener('mouseleave', scheduleHide);
  document.addEventListener('click', (e) => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('.fc-daygrid-day, .sport, .tile.free, .fc-layers-button')) hidePop(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hidePop(); });
}
