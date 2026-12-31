// Appointments from other calendars. The phone app reads them and shares them through the sync, so every device shows the same. Compass never changes them: { title, day (whole day), start, end } with dates as the calendar wants them.
import { state, commit, onChange } from '../../core/state.js';
import { readJSON, writeJSON } from '../../core/storage.js';

let list = [];
const listeners = [];
export const onAppointments = (fn) => listeners.push(fn);
export function setAppointments(items) { list = items; listeners.forEach((fn) => fn()); }

// What the phone sends, cleaned. A whole day is counted in UTC there, so its date is read in UTC too.
export function fromPhone(items, hidden) {
  const utc = (ms) => new Date(ms).toISOString().slice(0, 10);
  return items.filter((a) => a && Number.isFinite(a.from) && Number.isFinite(a.to) && Math.abs(a.from) < 4e12 && Math.abs(a.to) < 4e12 && !hidden.has(a.cal))
    .map((a) => ({ title: typeof a.title === 'string' && a.title ? a.title : 'Busy', day: !!a.day, start: a.day ? utc(a.from) : new Date(a.from), end: a.day ? utc(Math.max(a.to, a.from + 864e5)) : new Date(Math.max(a.to, a.from)) }));
}
export const appointments = () => list;
// Which Google calendars there are and which are shown. The phone app fills this in and keeps the choice.
let calendars = [], choose = () => {};
// all: their appointments, also the hidden ones. The fullest calendar comes first.
export function setCalendars(items, onChoose, all = []) { const n = new Map(); all.forEach((a) => a && n.set(a.cal, (n.get(a.cal) || 0) + 1)); calendars = items.map((c) => ({ ...c, n: n.get(c.id) || 0 })).sort((a, b) => b.n - a.n); choose = onChoose; }
export const googleCalendars = () => calendars;
export const chooseCalendar = (id, on) => choose(id, on);

// ---------- from the phone to your other devices ----------
const ID = 'appointments', HIDDEN = 'compass.appointments.hidden';
// On the phone: what it shows now, or null when you switched it off. It takes the place of what was there; an appointment that is gone is gone everywhere.
export function shareAppointments(found) {
  const value = found ? JSON.stringify(found) : '', old = state.outside.find((o) => o.id === ID);      // empty, not deleted: a deleted row would keep the names
  if ((old?.value || '') === value) return;
  state.outside = [...state.outside.filter((o) => o.id !== ID), { id: ID, value }];
  commit();
}
// Everywhere else: show what the phone shared. A calendar you hide here stays visible on the phone.
let shown;
function showShared() {
  const value = state.outside.find((o) => o.id === ID)?.value;
  if (value === shown) return;
  shown = value;
  let got = {};
  try { got = JSON.parse(value || '{}') || {}; } catch { /* damaged: show none */ }
  const names = (Array.isArray(got.calendars) ? got.calendars : []).filter((c) => c && Number.isFinite(c.id)), items = Array.isArray(got.list) ? got.list : [];
  const draw = () => {
    const hidden = new Set(readJSON(HIDDEN, []));
    setCalendars(names.map((c) => ({ id: c.id, name: (typeof c.name === 'string' && c.name ? c.name : 'Calendar').slice(0, 80), on: !hidden.has(c.id) })), (id, on) => { on ? hidden.delete(id) : hidden.add(id); writeJSON(HIDDEN, [...hidden]); draw(); }, items);
    setAppointments(fromPhone(items, hidden));
  };
  draw();
}
export function initAppointments() { if (window.CompassPhone) return; onChange(showShared); showShared(); }
