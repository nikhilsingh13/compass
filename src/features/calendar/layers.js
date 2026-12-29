// What lies around your tasks in the calendar: appointments and workouts, and the "Calendars" panel to show or hide each kind.
// Long appointments (work, sleep) are the frame of the day: a soft band behind everything. A workout during a booked class is one block with the class.
import { state } from '../../core/state.js';
import { readJSON, writeJSON } from '../../core/storage.js';
import { goodWorkouts, nameOf, timesOf, minutesOf, sortOf, SORTS } from '../../core/workouts.js';
import { ymd } from '../../core/dates.js';
import { el, checkRow, note } from '../../ui/dom.js';
import { appointments, googleCalendars, chooseCalendar } from './appointments.js';

const KEY = 'compass.calendar.hidden', LONG = 3 * 36e5, hidden = new Set(readJSON(KEY, []));
export const shows = (layer) => !hidden.has(layer);
export const SPORT = 'workout ';
const LAYER = (sort) => (sort === 'workout' ? 'workouts' : sort);

const isBand = (a) => !a.day && a.end - a.start >= LONG;
const together = (a, w) => Math.min(+a.end, w.finish) - Math.max(+a.start, w.start);
// Appointments and workouts, each workout with the class it belongs to (they share at least half of the longer one, so a short call in between is not the class).
function joined() {
  const list = appointments(), sports = goodWorkouts(state.workouts).filter((w) => shows(LAYER(sortOf(w)))), taken = new Set();
  const workouts = sports.map((w) => {
    const [a] = list.filter((x) => !x.day && !isBand(x) && !taken.has(x) && together(x, w) >= Math.max(x.end - x.start, w.finish - w.start) / 2).sort((x, y) => together(y, w) - together(x, w));
    if (a) taken.add(a);
    return { w, title: a ? `${a.title} ✓` : nameOf(w), booked: a?.title };
  });
  return { list: list.filter((a) => !taken.has(a)), workouts };
}
export const bookedFor = (w) => joined().workouts.find((x) => x.w.id === w.id)?.booked;

// hours: the view has hours, so a band can lie behind them.
export function aroundEvents(hours) {
  const { list, workouts } = joined();
  return [...list.map((a) => ({ title: a.title, start: a.start, end: a.end, allDay: a.day, editable: false, place: a.day ? -1 : 0, extendedProps: { outside: true }, ...(hours && isBand(a) ? { display: 'background', classNames: ['band'] } : { classNames: ['outside'] }) })),
    ...workouts.map(({ w, title }) => ({ id: SPORT + w.id, title, start: new Date(w.start), end: new Date(w.finish), editable: false, interactive: true, place: 0, classNames: ['outside', 'sport'] }))];
}
// The same for one day, as lines of text: "10:00 Dentist".
export function aroundLines(date) {
  const { list, workouts } = joined(), at = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const lines = list.filter((a) => (a.day ? a.start <= date && date < a.end : ymd(a.start) <= date && date <= ymd(new Date(Math.max(+a.start, a.end - 1)))))
    .map((a) => (a.day ? a.title : `${ymd(a.start) < date ? '00:00' : at(a.start)} ${a.title}`));
  return [...lines, ...workouts.filter(({ w }) => w.date === date).map(({ w, title }) => `${timesOf(w).slice(0, 5)} ${title}, ${minutesOf(w)} min`)].sort();
}

export function layersPanel(changed) {
  const own = (layer, label) => checkRow(label, shows(layer), (on) => { on ? hidden.delete(layer) : hidden.add(layer); writeJSON(KEY, [...hidden]); changed(); });
  const google = googleCalendars();
  return [el('h4', null, 'Calendars'), own('tasks', 'Tasks'), ...Object.keys(SORTS).map((s) => own(LAYER(s), SORTS[s].label)), ...google.map((c) => checkRow(c.name, c.on, (on) => chooseCalendar(c.id, on))),
    ...(google.length ? [] : [note('Your Google calendars show in the phone app, when they are switched on in Settings.')])];
}
