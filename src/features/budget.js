// The time budget of today, as a tile on the Tasks page. Pressing it shows what the day holds, your anchors first.
import { el, button, note } from '../ui/dom.js';
import { activeTasks } from '../core/archive.js';
import { byId, moveTask } from '../core/model.js';
import { todayOrder } from '../core/brief.js';
import { todayStr, ymd } from '../core/dates.js';
import { dayBudget, budgetLine, lengthOf, lasts, about } from '../core/budget.js';
import { openEdit } from '../ui/edit-dialog.js';
import { busyTimes } from './calendar/layers.js';
import { onAppointments } from './calendar/appointments.js';
import { showPanel, hidePop } from './calendar/day-popover.js';

const count = (date) => dayBudget(activeTasks(), busyTimes(date), date);
export function budgetTile() {
  const b = count(todayStr()), t = button('', () => showBudget(t, todayStr()), 'tile free'), over = b.planned > b.free + 4;
  t.append(el('span', 'k', 'Free today'), el('div', 'wbig', about(b.free)), el('div', 'src', over ? `${about(b.planned - b.free)} more planned than fits` : b.planned ? `${about(b.planned)} planned` : 'nothing planned'));
  t.title = 'See what today holds';
  return t;
}
// The time left gets less, and appointments may arrive while you look: only the tile is drawn again.
function redraw() { const old = document.querySelector('.tile.free'); if (old && !document.hidden) old.replaceWith(budgetTile()); }
onAppointments(redraw); setInterval(redraw, 60000); document.addEventListener('visibilitychange', redraw);

function showBudget(anchor, date) {
  const box = el('div'), next = new Date(date + 'T12:00'); next.setDate(next.getDate() + 1);
  const draw = () => {
    const b = count(date);
    if (!b) return;
    const list = el('ul', 'holds'), order = todayOrder(b.tasks, date), full = b.planned > b.free + 4;
    [...order.filter((t) => t.anchor), ...order.filter((t) => !t.anchor)].forEach((t) => {
      const li = el('li'), name = button(t.title, () => { hidePop(); openEdit(t.id); }, 'name');
      li.append(name, el('small', null, (t.anchor ? 'Anchor · ' : '') + lasts(lengthOf(t))));
      if (full && !t.anchor && !t.repeat) li.append(button(date === todayStr() ? 'Tomorrow' : 'Next day', (e) => { e.stopPropagation(); const x = byId(t.id); if (x) moveTask(x, ymd(next)); draw(); }));
      list.append(li);
    });
    box.replaceChildren(el('h4', null, budgetLine(b)), ...(b.tasks.length ? [list] : [note('No tasks on this day.')]));
  };
  draw(); showPanel(anchor, [box], 'budget');
}
