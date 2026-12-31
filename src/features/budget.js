// The time budget of today, as a tile on the Tasks page. Pressing it shows what the day holds, your anchors first.
import { el, button } from '../ui/dom.js';
import { activeTasks } from '../core/archive.js';
import { byId, moveTask } from '../core/model.js';
import { todayOrder } from '../core/brief.js';
import { todayStr, ymd } from '../core/dates.js';
import { dayBudget, lasts } from '../core/budget.js';
import { openEdit } from '../ui/edit-dialog.js';
import { busyTimes } from './calendar/layers.js';
import { onAppointments } from './calendar/appointments.js';
import { showPanel, hidePop } from './calendar/day-popover.js';

const count = (date) => dayBudget(activeTasks(), busyTimes(date), date, new Date(), busyTimes(date, true));
export function budgetTile() {
  const b = count(todayStr()), t = button('', () => showBudget(t, todayStr()), 'tile free'), n = b.tasks.length;
  t.append(el('span', 'k', 'Free today'), el('div', 'wbig', lasts(Math.max(0, b.free))), el('div', 'src', b.free < 0 ? `${lasts(-b.free)} more planned than fits` : n ? `after your ${n === 1 ? 'task' : `${n} tasks`} and what is in the calendar` : 'after what is in the calendar'));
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
    const list = el('ul', 'holds'), takes = new Map(b.tasks.map((x) => [x.t.id, x.takes])), order = todayOrder(b.tasks.map((x) => x.t), date), n = order.length;
    [...order.filter((t) => t.anchor), ...order.filter((t) => !t.anchor)].forEach((t) => {
      const li = el('li'), name = button(t.title, () => { hidePop(); openEdit(t.id); }, 'name');
      li.append(name, el('small', null, (t.anchor ? 'Anchor · ' : '') + (takes.get(t.id) ? lasts(takes.get(t.id)) : 'in a block')));
      if (b.free < 0 && !t.anchor && !t.repeat) li.append(button('Tomorrow', (e) => { e.stopPropagation(); const x = byId(t.id); if (x) moveTask(x, ymd(next)); draw(); }));
      list.append(li);
    });
    const facts = el('dl', 'facts sum'), line = (k, v, cls) => facts.append(el('dt', cls, k), el('dd', cls, v));
    line('Now until midnight', lasts(b.span)); line(b.night ? 'Night, blocks, appointments' : 'Sleep, blocks, appointments', '− ' + lasts(b.taken));
    if (n) line(n === 1 ? '1 task' : `${n} tasks`, '− ' + lasts(b.planned));
    line(b.free < 0 ? 'Too much' : 'Free', lasts(Math.abs(b.free)), 'end');
    box.replaceChildren(facts, ...(n ? [list] : []));
  };
  draw(); showPanel(anchor, [box], 'budget');
}
