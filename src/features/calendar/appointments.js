// Appointments from other calendars (the phone app reads them). Only shown, never stored, synced or changed: { title, day (whole day), start, end } with dates as the calendar wants them.
import { ymd } from '../../core/dates.js';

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
export const appointmentEvents = () => list.map((a) => ({ title: a.title, start: a.start, end: a.end, allDay: a.day, editable: false, place: a.day ? -1 : 0, classNames: ['outside'], extendedProps: { outside: true } }));

// The appointments of one day, as lines of text: "10:00 Dentist".
export function appointmentsOn(date) {
  return list.filter((a) => (a.day ? a.start <= date && date < a.end : ymd(a.start) <= date && date <= ymd(new Date(Math.max(a.start, a.end - 1)))))
    .map((a) => (a.day ? a.title : `${ymd(a.start) < date ? '00:00' : a.start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })} ${a.title}`));
}
