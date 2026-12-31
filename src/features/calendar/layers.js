// What lies around your tasks in the calendar: your own blocks, appointments and workouts, and the "Calendars" panel to show or hide each kind.
// Long appointments (work, sleep) are the frame of the day: a soft band behind everything. A workout during a booked class is one block with the class.
import { state } from '../../core/state.js';
import { readJSON, writeJSON } from '../../core/storage.js';
import { goodWorkouts, nameOf, timesOf, minutesOf, sortOf, sortNamed, SORTS } from '../../core/workouts.js';
import { activeTasks } from '../../core/archive.js';
import { LENGTH } from '../../core/blocks.js';
import { occurrences } from '../../core/own-blocks.js';
import { nights, withSleep } from '../../core/sleep.js';
import { garmin } from '../../connectors/helper-sources.js';
import { nameKey } from '../../core/doubles.js';
import { ymd } from '../../core/dates.js';
import { el, checkRow, note } from '../../ui/dom.js';
import { appointments, googleCalendars, chooseCalendar } from './appointments.js';

const KEY = 'compass.calendar.hidden', LONG = 3 * 36e5, hidden = new Set(readJSON(KEY, []));
const shows = (layer) => !hidden.has(layer);
export const SPORT = 'workout ', OWN = 'own ';
const LAYER = (sort) => (sort === 'workout' ? 'workouts' : sort);

const isBand = (a) => !a.day && a.end - a.start >= LONG;
const together = (a, w) => Math.min(+a.end, w.finish) - Math.max(+a.start, w.start);
const most = (a, b) => Math.max(a.end - a.start, b.end - b.start) / 2, shared = (a, b) => Math.min(a.end, b.end) - Math.max(a.start, b.start);
// The same thing in Google and in Compass (a long one at about the same time, or a short one with the same name) is shown once: yours.
const same = (mine, a) => !a.day && shared(mine, a) >= most(mine, a) && (isBand(mine) ? isBand(a) : nameKey(mine.title) === nameKey(a.title));
const touches = (a, from, to) => (a.day ? a.end > ymd(from) && a.start <= ymd(to) : a.end > from && a.start < to);
// Your blocks and appointments, with the sleep your watch measured. It looks a day further on both sides: you may have slept at another time than planned, across midnight.
function around(from, to, planned) {
  const a = new Date(from), b = new Date(to); a.setDate(a.getDate() - 1); b.setDate(b.getDate() + 1);
  const own = shows('blocks') ? occurrences(state.blocks, a, b) : [], list = [...own, ...appointments().filter((x) => touches(x, a, b) && !own.some((o) => same(o, x)))];
  return (planned || !shows('sleep') ? list : withSleep(list, nights(garmin.read, a, b))).filter((x) => touches(x, from, to));
}
// What lies between two moments: your own blocks, appointments, and workouts, each workout with the class it belongs to (they share at least half of the longer one, so a short call in between is not the class).
// planned: the sleep you planned, also when the watch knows better.
function joined(from, to, whole = false, planned = false) {
  const list = around(from, to, planned), taken = new Set();
  const workouts = goodWorkouts(state.workouts).filter((w) => w.finish > from && w.start < to && shows(LAYER(sortOf(w)))).map((w) => {
    const [a] = list.filter((x) => !x.day && !isBand(x) && !taken.has(x) && together(x, w) >= Math.max(x.end - x.start, w.finish - w.start) / 2).sort((x, y) => together(y, w) - together(x, w));
    if (a) taken.add(a);
    return { w, title: a ? `${a.title} ✓` : nameOf(w), booked: a?.title };
  });
  const left = list.filter((a) => !taken.has(a));
  if (!whole) return { list: left, workouts };
  const inside = activeTasks().filter((t) => t.at && t.due >= ymd(from) && t.due <= ymd(to)).map((t) => within(t, left, workouts)).filter(Boolean);
  return { list: left.filter((a) => !inside.some((x) => x.lesson === a)), workouts: workouts.filter((x) => !inside.some((y) => y.seen.includes(x))) };
}
// A task such as "Tuesday workout" with a time is one block with the class inside that time and with what the watch saw: { lesson, seen }.
const LESSON = [20 * 6e4, 2 * 36e5];
function within(t, list, workouts) {
  const start = new Date(`${t.due}T${t.at}`), end = new Date(+start + (t.minutes || LENGTH) * 6e4), sort = sortNamed(t.title, workouts.map((x) => x.w));
  if (!sort) return null;
  const seen = workouts.filter(({ w }) => sortOf(w) === sort && Math.min(+end, w.finish) - Math.max(+start, w.start) >= (w.finish - w.start) / 2);
  const lesson = sort === 'workout' && !seen.some((x) => x.booked) && list.filter((a) => !a.day && !a.block && a.start >= start && a.end <= end && a.end - a.start >= LESSON[0] && a.end - a.start <= LESSON[1]).sort((a, b) => (b.end - b.start) - (a.end - a.start))[0];
  return { lesson: lesson || null, seen };
}
// The name of a task in the calendar, with the class in it: "Tuesday workout · 12:00 CLASS ✓".
export function blockTitle(t) {
  if (!t.at || !sortNamed(t.title, goodWorkouts(state.workouts).filter((w) => w.date === t.due))) return t.title;
  const { list, workouts } = joined(...dayOf(t.due)), x = within(t, list, workouts), booked = x?.seen.find((y) => y.booked)?.booked;
  const lesson = x?.lesson ? `${x.lesson.start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} ${x.lesson.title}` : booked;
  return t.title + (lesson ? ` · ${lesson}` : '') + (x?.seen.length ? ' ✓' : '');
}
const dayOf = (date) => { const from = new Date(date + 'T00:00'), to = new Date(from); to.setDate(to.getDate() + 1); return [from, to]; };
export const bookedFor = (w) => joined(new Date(w.start - LONG), new Date(w.finish + LONG)).workouts.find((x) => x.w.id === w.id)?.booked;

// hours: the view has hours, so a band can lie behind them. Your own blocks can be pressed; a short one for a single day can also be moved.
export function aroundEvents(from, to, hours) {
  const { list, workouts } = joined(from, to, true);
  return [...list.map((a) => {
    const band = hours && isBand(a), cls = [band ? 'band' : 'outside', ...(a.block ? ['mine'] : [])];
    return { ...(a.block ? { id: `${OWN}${a.date} ${a.block.id}`, interactive: true } : {}), title: hours && a.long ? a.long : a.title, start: a.start, end: a.end, allDay: a.day, editable: !!a.block && !a.block.days && !band && !a.slept, place: a.day ? -1 : 0, classNames: cls, ...(band ? { display: 'background' } : {}), extendedProps: { outside: !a.block, slept: a.long } };
  }),
    ...workouts.map(({ w, title }) => ({ id: SPORT + w.id, title, start: new Date(w.start), end: new Date(w.finish), editable: false, interactive: true, place: 0, classNames: ['outside', 'sport'] }))];
}
// The hours of a day that are taken, as pairs of moments. Whole-day things like a birthday take none.
export function busyTimes(date, planned = false) {
  const { list, workouts } = joined(...dayOf(date), true, planned);
  return [...list.filter((a) => !a.day).map((a) => [a.start, a.end]), ...workouts.map(({ w }) => [w.start, w.finish])];
}
// The same for one day, as lines of text: "10:00 Dentist".
export function aroundLines(date) {
  const { list, workouts } = joined(...dayOf(date)), at = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const lines = list.filter((a) => !a.day || (a.start <= date && date < a.end)).map((a) => (a.day ? a.title : `${ymd(a.start) < date ? '00:00' : at(a.start)} ${a.title}`));
  return [...lines, ...workouts.filter(({ w }) => w.date === date).map(({ w, title }) => `${timesOf(w).slice(0, 5)} ${title}, ${minutesOf(w)} min`)].sort();
}

// What to show around your tasks. The tasks themselves always show.
export function layersPanel(changed) {
  const own = (layer, label) => checkRow(label, shows(layer), (on) => { on ? hidden.delete(layer) : hidden.add(layer); writeJSON(KEY, [...hidden]); changed(); });
  const google = googleCalendars(), full = google.filter((c) => c.n), empty = google.filter((c) => !c.n), row = (c) => checkRow(c.name, c.on, (on) => chooseCalendar(c.id, on));
  const rest = el('details'); rest.append(el('summary', null, `${empty.length} empty`), ...empty.map(row));
  return [el('h4', null, 'From Compass'), own('blocks', 'My blocks'), own('sleep', 'Sleep from Garmin'), ...Object.keys(SORTS).map((s) => own(LAYER(s), SORTS[s].label)),
    el('h4', null, 'From Google'), ...(full.length || !google.length ? [] : [note('Nothing in them in these months.')]), ...full.map(row), ...(empty.length ? [rest] : []),
    ...(google.length ? [] : [note('Your Google calendars come from the phone app. Switch them on there, in Settings.')])];
}
