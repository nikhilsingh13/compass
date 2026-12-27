// Which device numbers are news. The laptop's helper and the phone app both read Garmin and Withings, and round a little differently.
// So a device only writes when its own reading changed since last time: then the two never keep correcting each other.
import { readJSON } from './storage.js';

const KEY = 'compass.readings';
const UP = new Set(['steps', 'distance', 'floors', 'hr.max']), DOWN = new Set(['hr.min']);      // within a day these only go one way, so an older reading never wins
const id = (r) => `${r.date} ${r.metric} ${r.source}`;

export function newReadings(rows, known, before = readJSON(KEY, {})) {
  const have = new Map(known.map((m) => [id(m), m.value]));
  return rows.filter((r) => {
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
