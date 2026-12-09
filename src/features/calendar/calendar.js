// The Calendar page (FullCalendar, loaded from vendor/). Each task with a due date is an event.
import { $ } from '../../ui/dom.js';
import { state } from '../../core/state.js';
import { byId, moveTask } from '../../core/model.js';
import { ymd } from '../../core/dates.js';
import { onNavigate } from '../../core/router.js';
import { openEdit } from '../../ui/edit-dialog.js';
import { updateBadges, showPop, hidePop } from './day-popover.js';

let calendar;

const events = () => state.tasks.filter((t) => t.due).map((t) => ({
  id: t.id, title: t.title, start: t.due, allDay: true, classNames: t.done ? ['done'] : [],
}));

export function initCalendar() {
  const narrow = matchMedia('(max-width: 800px)').matches;
  calendar = new FullCalendar.Calendar($('calendar'), {
    initialView: narrow ? 'listWeek' : 'dayGridMonth',
    height: '100%', firstDay: 1, weekNumbers: true, nowIndicator: true, editable: true, selectable: false,
    headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,listWeek' },
    buttonText: { dayGridMonth: 'Month', timeGridWeek: 'Week', listWeek: 'List', today: 'Today' },
    // FullCalendar hands this function a callback and waits for it to be called.
    events: (info, ok) => { ok(events()); setTimeout(updateBadges, 0); },
    datesSet: () => setTimeout(updateBadges, 0),
    // Clicking a day opens its panel (the count badge does the same by itself).
    dateClick: (info) => {
      if (info.jsEvent && info.jsEvent.target.closest && info.jsEvent.target.closest('.badge')) return;
      showPop(info.dayEl, info.dateStr, true);
    },
    eventClick: (info) => openEdit(info.event.id),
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

// While a side panel slides open or shut (0.3 s), keep the calendar the right size.
export function animateResize() {
  if (!calendar) return;
  const t0 = Date.now(), tick = () => { calendar.updateSize(); if (Date.now() - t0 < 300) requestAnimationFrame(tick); };
  tick();
}
