// The little count badge on each calendar day ("2/5", or "-" when nothing is planned) and the pop-up list it opens.
import { $, el, button } from '../../ui/dom.js';
import { buildTree } from '../../ui/lists.js';
import { openEdit } from '../../ui/edit-dialog.js';
import { addTask, tasksOn } from '../../core/model.js';
import { todayStr } from '../../core/dates.js';
import { openPlan } from './plan-day.js';
import { appointmentsOn } from './appointments.js';

const pop = $('pop');
let popState = null, hideTimer = null;       // popState: { date, pinned } while open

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

export function hidePop() { pop.hidden = true; popState = null; }
function scheduleHide() {
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => { if (popState && !popState.pinned) hidePop(); }, 250);
}

export function showPop(anchor, date, pinned) {
  clearTimeout(hideTimer);
  popState = { date, pinned };
  const title = el('h4', null, new Date(date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }));
  const tree = buildTree(tasksOn(date), (li, t) => { li.querySelector('span.t').onclick = () => { hidePop(); openEdit(t.id); }; });
  const form = el('form', 'add'), inp = el('input');
  inp.placeholder = 'Add a task for this day, press Enter'; inp.setAttribute('aria-label', 'Add a task for this day');
  form.append(inp);
  form.onsubmit = (e) => { e.preventDefault(); addTask(inp.value, date); };
  if (!tasksOn(date).length) tree.append(el('p', 'empty', 'Nothing planned.'));
  pop.replaceChildren(title, ...appointmentsOn(date).map((a) => el('p', 'outside', a)), tree, form);
  if (date >= todayStr()) pop.append(button('Choose from your tasks', () => { hidePop(); openPlan(date); }, 'quiet'));
  setTimeout(() => inp.focus(), 0);
  pop.hidden = false;
  const r = anchor.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(r.left, innerWidth - 276)) + 'px';
  const below = r.bottom + 6;
  pop.style.top = (below + pop.offsetHeight > innerHeight ? Math.max(8, r.top - pop.offsetHeight - 6) : below) + 'px';
}

// The page redraws after every change. Close the pop-up first, and call the returned function after to put it back.
export function suspendPopover() {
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
  document.addEventListener('click', (e) => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('.fc-daygrid-day')) hidePop(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hidePop(); });
}
