// Appointments from other calendars (the phone app reads them). Only shown, never stored, synced or changed: { title, day (whole day), start, end } with dates as the calendar wants them.

let list = [];
const listeners = [];
export const onAppointments = (fn) => listeners.push(fn);
export function setAppointments(items) { list = items; listeners.forEach((fn) => fn()); }

// What the phone sends, cleaned. A whole day is counted in UTC there, so its date is read in UTC too.
export function fromPhone(items, hidden) {
  const utc = (ms) => new Date(ms).toISOString().slice(0, 10);
  return items.filter((a) => a && Number.isFinite(a.from) && Number.isFinite(a.to) && Math.abs(a.from) < 4e12 && Math.abs(a.to) < 4e12 && !hidden.has(a.cal))
    .map((a) => ({ title: String(a.title || 'Busy'), day: !!a.day, start: a.day ? utc(a.from) : new Date(a.from), end: a.day ? utc(Math.max(a.to, a.from + 864e5)) : new Date(Math.max(a.to, a.from)) }));
}
export const appointments = () => list;
// Which Google calendars there are and which are shown. The phone app fills this in and keeps the choice.
let calendars = [], choose = () => {};
export function setCalendars(items, onChoose) { calendars = items; choose = onChoose; }
export const googleCalendars = () => calendars;
export const chooseCalendar = (id, on) => choose(id, on);
