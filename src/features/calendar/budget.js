// The time budget in the calendar: one line on top of the Day view. Pressing it shows what the day holds, your anchors first.
import { el, button, note } from '../../ui/dom.js';
import { activeTasks } from '../../core/archive.js';
import { byId, moveTask } from '../../core/model.js';
import { todayOrder } from '../../core/brief.js';
import { todayStr, ymd } from '../../core/dates.js';
import { dayBudget, budgetLine, lengthOf, lasts } from '../../core/budget.js';
import { openEdit } from '../../ui/edit-dialog.js';
import { busyTimes } from './layers.js';
import { showPanel, hidePop } from './day-popover.js';

export const BUDGET = 'budget ';
const count = (date) => dayBudget(activeTasks(), busyTimes(date), date);
export function budgetEvent(date) {
  const b = count(date);
  return b ? [{ id: BUDGET + date, title: budgetLine(b), start: date, allDay: true, place: -2, editable: false, interactive: true, classNames: ['plan', 'budget'] }] : [];
}

export function showBudget(anchor, date) {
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
