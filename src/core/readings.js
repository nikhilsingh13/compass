// Which device numbers are news. The phone app (Health Connect) and the laptop's helper both read Garmin and Withings, and differ a little.
// The phone leads: it writes down until which day it has read each device, and up to that day the laptop only adds what Health Connect does not have.
// Without the phone, a device only writes when its own reading changed since last time.
import { readJSON } from './storage.js';

const KEY = 'compass.readings', SEEN = 'phone.';
const FROM_PHONE = new Set(['sleep.hours', 'sleep.start', 'sleep.end', 'sleep.deep', 'sleep.rem', 'hr.resting', 'hr.min', 'hr.max', 'steps', 'distance', 'floors', 'workout', 'kcal',
  'weight.kg', 'body.fat', 'body.fatkg', 'body.muscle', 'body.water', 'body.bone', 'body.kcal']);
const UP = new Set(['steps', 'distance', 'floors', 'hr.max']), DOWN = new Set(['hr.min']);      // within a day these only go one way, so an older reading never wins
const id = (r) => `${r.date} ${r.metric} ${r.source}`;

// For the phone: everything that differs, and per device a mark with the last day read.
export function phoneReadings(rows, known, today) {
  const have = new Map(known.map((m) => [id(m), m.value])), marks = [...new Set(rows.map((r) => r.source))].filter((s) => s !== 'phone').map((s) => ({ date: today, metric: SEEN + s, source: 'phone', value: 1 }));
  return [...rows, ...marks].filter((r) => Number.isFinite(r.value) && have.get(id(r)) !== r.value);
}

export function newReadings(rows, known, before = readJSON(KEY, {})) {
  const have = new Map(known.map((m) => [id(m), m.value])), seen = {};
  known.forEach((m) => { if (m.source === 'phone' && m.metric.startsWith(SEEN)) { const s = m.metric.slice(SEEN.length); if (!seen[s] || m.date > seen[s]) seen[s] = m.date; } });
  return rows.filter((r) => {
    if (FROM_PHONE.has(r.metric) && r.date <= (seen[r.source] || '')) return false;
    const old = have.get(id(r));
    if (!Number.isFinite(r.value) || r.value === old) return false;
    if (old === undefined) return true;
    if (UP.has(r.metric)) return r.value > old;
    if (DOWN.has(r.metric)) return r.value < old;
    return before[id(r)] !== r.value;
  });
}
// After they are saved.
export function keepReadings(rows) {
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(rows.map((r) => [id(r), r.value])))); } catch { /* no room: they are only compared again */ }
}
