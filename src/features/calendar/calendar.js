// The Calendar page (FullCalendar, loaded from vendor/). A task with a date is an event for the whole day, one with a time is a block you can move and stretch.
import { $ } from '../../ui/dom.js';
import { state } from '../../core/state.js';
import { activeTasks } from '../../core/archive.js';
import { byId, moveBlock, saveOwn } from '../../core/model.js';
import { LENGTH, toMinutes } from '../../core/blocks.js';
import { ymd, todayStr } from '../../core/dates.js';
import { todayOrder } from '../../core/brief.js';
import { onNavigate } from '../../core/router.js';
import { openEdit } from '../../ui/edit-dialog.js';
import { openPlan } from './plan-day.js';
import { openBlock } from './block-form.js';
import { onAppointments } from './appointments.js';
import { aroundEvents, blockTitle, bookedFor, layersPanel, SPORT, OWN } from './layers.js';
import { updateBadges, showPop, hidePop, showWorkout, showPanel } from './day-popover.js';

let calendar, shown = 0, hours = false;
const hasHours = () => !!calendar && calendar.view.type.startsWith('timeGrid');      // only there can work or sleep lie behind the rest

// Blocks always show. Of the tasks for the whole day only the first few do, in the order of Today, then "17 more".
const MORE = 'more ', unfolded = new Set(), few = () => (innerHeight < 500 && innerWidth > 800 ? 2 : 3);      // a phone held sideways has little height
function events() {
  const FEW = few(), out = [], days = new Map(), base = (t) => ({ id: t.id, title: t.title, classNames: t.done ? ['done'] : [] });
  activeTasks().forEach((t) => {
    if (!t.due) return;
    if (t.at) out.push({ ...base(t), title: blockTitle(t), start: `${t.due}T${t.at}`, end: until(t), allDay: false, place: 0 });
    else if (days.has(t.due)) days.get(t.due).push(t); else days.set(t.due, [t]);
  });
  days.forEach((list, day) => {
    const all = [...todayOrder(list, day), ...list.filter((t) => t.done)], fold = all.length > FEW + 1, open = !fold || unfolded.has(day);      // "1 more" would take as much room as the task
    (open ? all : all.slice(0, FEW)).forEach((t, nr) => out.push({ ...base(t), start: day, allDay: true, place: 1, nr }));
    if (fold) out.push({ id: MORE + day, title: open ? 'Show less' : `${all.length - FEW} more`, start: day, allDay: true, place: 2, editable: false, interactive: true, classNames: ['plan'] });
  });
  return out;
}
// Month, Week, Day, List: the soft pill behind them glides to the one you press (the gliding itself is in the CSS).
const VIEWS = ['dayGridMonth', 'timeGridWeek', 'timeGridDay', 'listWeek'];
function slide() { $('calendar').querySelector(`.fc-${VIEWS[0]}-button`)?.parentElement.style.setProperty('--at', VIEWS.indexOf(calendar.view.type)); }
// The list opens at today: the days before it are above, up to Monday, and the rest of the week is below.
function toToday() {
  const day = $('calendar').querySelector(`.fc-list-day[data-date="${todayStr()}"]`), box = day?.closest('.fc-scroller'), table = day?.closest('table');
  if (!box || !box.clientHeight) return;
  table.style.marginBottom = '0px';
  const top = day.getBoundingClientRect().top - table.getBoundingClientRect().top;
  table.style.marginBottom = `${Math.max(0, box.clientHeight - (table.offsetHeight - top))}px`;      // room below, so that late in the week today can still be on top
  box.scrollTop = top;
}
// In the list the day unfolds; in the week and the day its panel opens, so the hours stay in sight.
function more(day, anchor) {
  if (calendar.view.type !== 'listWeek' && !unfolded.has(day)) return showPop(anchor, day, true);
  if (!unfolded.delete(day)) unfolded.add(day);
  refreshCalendar();
}
function until(t) { const d = new Date(t.due + 'T00:00'); d.setMinutes(toMinutes(t.at) + (t.minutes || LENGTH)); return d; }
const clock = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
// Pressing a long block of your own opens it. It covers hours you may still want to use, so its form can also put something new at the hour you pressed.
const onBand = (e) => !!e?.target.closest?.('.band.mine');
function spotOf(e) {
  const day = e.target.closest('[data-date]')?.dataset.date, slot = [...document.querySelectorAll('.fc-timegrid-slot-lane')].filter((x) => x.getBoundingClientRect().top <= e.clientY).at(-1);
  return day && slot ? { day, at: slot.dataset.time.slice(0, 5) } : null;
}
// After dragging or stretching. Dropped on the whole-day line, a block loses its time.
function moved(info) {
  const t = byId(info.event.id), { start, end, allDay, id } = info.event, own = id.startsWith(OWN) && state.blocks.find((b) => b.id === id.slice(15));
  if (own && start && !allDay) return saveOwn({ date: ymd(start), at: clock(start), minutes: end ? Math.round((end - start) / 60000) : own.minutes }, own);
  if (!t || !start) return info.revert();
  moveBlock(t, ymd(start), allDay ? null : clock(start), end && !allDay ? Math.round((end - start) / 60000) : null);
}
// "+ Add" as the last line of every day from today on, also when nothing is planned. The month grid hides it, like every title.
const PLAN = 'plan ';
function adders(from, to) {
  const out = [], today = todayStr();
  for (const d = new Date(from); d < to; d.setDate(d.getDate() + 1)) { const day = ymd(d); if (day >= today) out.push({ id: PLAN + day, title: '+ Add', start: day, allDay: true, place: 3, editable: false, interactive: true, classNames: ['plan'] }); }
  return out;
}

const CLOCK = { hour: '2-digit', minute: '2-digit', hour12: false };

export function initCalendar() {
  const narrow = matchMedia('(max-width: 800px)').matches;
  calendar = new FullCalendar.Calendar($('calendar'), {
    initialView: narrow ? 'listWeek' : 'dayGridMonth',
    height: '100%', firstDay: 1, weekNumbers: true, nowIndicator: true, slotEventOverlap: false, editable: true, selectable: false,
    eventOrder: 'place,start,-duration,allDay,nr,title',      // blocks by the clock, then the tasks of the day, what is finished, and + Add
    scrollTime: `${String(Math.max(0, new Date().getHours() - 1)).padStart(2, '0')}:00`, defaultTimedEventDuration: { minutes: LENGTH }, snapDuration: { minutes: 15 }, eventTimeFormat: CLOCK, slotLabelFormat: CLOCK, allDayText: '',
    views: { timeGridWeek: { displayEventTime: false }, timeGridDay: { displayEventTime: false, dayHeaders: false, titleFormat: { weekday: narrow ? 'short' : 'long', day: 'numeric', month: narrow ? 'short' : 'long' } }, ...(narrow ? { listWeek: { titleFormat: { month: 'short', day: 'numeric' } }, timeGridWeek: { displayEventTime: false, titleFormat: { month: 'short', day: 'numeric' } }, dayGridMonth: { titleFormat: { month: 'short', year: 'numeric' } } } : {}) },      // in the week the hours stand on the left
    headerToolbar: { left: 'prev,next today layers', center: 'title', right: VIEWS.join() },
    buttonText: { dayGridMonth: 'Month', timeGridWeek: 'Week', timeGridDay: 'Day', listWeek: 'List', today: 'Today' },
    windowResize: () => { if (shown !== few()) { shown = few(); refreshCalendar(); } },
    // FullCalendar hands this function a callback and waits for it to be called.
    events: (info, ok) => { ok([...events(), ...aroundEvents(info.start, info.end, hasHours()), ...adders(info.start, info.end)]); setTimeout(updateBadges, 0); },
    datesSet: () => { slide(); setTimeout(toToday, 0); if (hours !== hasHours()) { hours = hasHours(); setTimeout(refreshCalendar, 0); } setTimeout(updateBadges, 0); },
    customButtons: { layers: { text: 'Calendars', click: (e, b) => showPanel(b, layersPanel(refreshCalendar)) } },
    // Clicking a day opens its panel (the count badge does the same by itself).
    dateClick: (info) => {
      if (info.jsEvent && info.jsEvent.target.closest && info.jsEvent.target.closest('.badge')) return;
      if (onBand(info.jsEvent)) return;                                                        // eventClick opens the block
      if (!info.allDay) return openBlock(ymd(info.date), clock(info.date));                    // an empty hour: what goes here?
      showPop(info.dayEl, info.dateStr, true);
    },
    eventClick: (info) => { const id = info.event.id; if (id.startsWith(OWN)) { openBlock(id.slice(4, 14), null, id.slice(15), info.event.display === 'background' ? spotOf(info.jsEvent) : null, info.event.extendedProps.slept); return; } if (info.event.extendedProps.outside) return; if (id.startsWith(SPORT)) { const w = state.workouts.find((x) => SPORT + x.id === id); if (w) showWorkout(info.el, w, bookedFor(w)); return; } if (id.startsWith(MORE)) more(id.slice(MORE.length), info.el); else if (id.startsWith(PLAN)) openPlan(id.slice(PLAN.length)); else openEdit(id); },
    eventDrop: moved, eventResize: moved,
  });
  shown = few(); calendar.render(); slide();
  onAppointments(refreshCalendar);
  onNavigate((page) => {
    hidePop(); if (page !== 'calendar') unfolded.clear();
    if (page === 'calendar') setTimeout(() => { calendar.updateSize(); updateBadges(); toToday(); }, 0);
  });
}

export const refreshCalendar = () => calendar && calendar.refetchEvents();
