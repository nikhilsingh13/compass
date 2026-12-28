// The Calendar page (FullCalendar, loaded from vendor/). Each task with a due date is an event.
import { $ } from '../../ui/dom.js';
import { state } from '../../core/state.js';
import { byId, moveTask } from '../../core/model.js';
import { ymd, todayStr } from '../../core/dates.js';
import { onNavigate } from '../../core/router.js';
import { openEdit } from '../../ui/edit-dialog.js';
import { openPlan } from './plan-day.js';
import { updateBadges, showPop, hidePop } from './day-popover.js';

let calendar;

const events = () => state.tasks.filter((t) => t.due).map((t) => ({
  id: t.id, title: t.title, start: t.due, allDay: true, place: t.done ? 1 : 0, classNames: t.done ? ['done'] : [],
}));
// "+ Add" as the last line of every day from today on, also when nothing is planned. The month grid hides it, like every title.
const PLAN = 'plan ';
function adders(from, to) {
  const out = [], today = todayStr();
  for (const d = new Date(from); d < to; d.setDate(d.getDate() + 1)) { const day = ymd(d); if (day >= today) out.push({ id: PLAN + day, title: '+ Add', start: day, allDay: true, place: 2, editable: false, interactive: true, classNames: ['plan'] }); }
  return out;
}

export function initCalendar() {
  const narrow = matchMedia('(max-width: 800px)').matches;
  calendar = new FullCalendar.Calendar($('calendar'), {
    initialView: narrow ? 'listWeek' : 'dayGridMonth',
    height: '100%', firstDay: 1, weekNumbers: true, nowIndicator: true, editable: true, selectable: false,
    eventOrder: 'start,-duration,allDay,place,title',
    ...(narrow ? { views: { listWeek: { titleFormat: { month: 'short', day: 'numeric' } }, timeGridWeek: { titleFormat: { month: 'short', day: 'numeric' } }, dayGridMonth: { titleFormat: { month: 'short', year: 'numeric' } } } } : {}),
    headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,listWeek' },
    buttonText: { dayGridMonth: 'Month', timeGridWeek: 'Week', listWeek: 'List', today: 'Today' },
    // FullCalendar hands this function a callback and waits for it to be called.
    events: (info, ok) => { ok([...events(), ...adders(info.start, info.end)]); setTimeout(updateBadges, 0); },
    datesSet: () => setTimeout(updateBadges, 0),
    // Clicking a day opens its panel (the count badge does the same by itself).
    dateClick: (info) => {
      if (info.jsEvent && info.jsEvent.target.closest && info.jsEvent.target.closest('.badge')) return;
      showPop(info.dayEl, info.dateStr, true);
    },
    eventClick: (info) => { const id = info.event.id; if (id.startsWith(PLAN)) openPlan(id.slice(PLAN.length)); else openEdit(id); },
    eventDrop: (info) => {
      const t = byId(info.event.id);
      if (!t || !info.event.start) return info.revert();
      moveTask(t, ymd(info.event.start));
    },
  });
  calendar.render();
  onNavigate((page) => {
    hidePop();
    if (page === 'calendar') setTimeout(() => { calendar.updateSize(); updateBadges(); }, 0);
  });
}

export const refreshCalendar = () => calendar && calendar.refetchEvents();
