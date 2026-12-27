// Where you are, by name: the browser gives a position, the helper (backend/place.py) turns it into "area, city".
// Only the name and a position rounded to about 10 km (for the weather) are kept here. Without the helper there is no name.
import { settings, saveSettings } from '../core/settings.js';
import { refresh } from '../core/router.js';
import { fetchWeather } from './weather.js';
import { helper, placeName, onHelperChange } from './helper.js';

const EVERY = 30 * 60 * 1000;
let looked = 0;
const OLD = 'Current location';              // what versions before 0.4.0 stored instead of a name

export async function arrive({ latitude, longitude }) {
  const w = settings.weather, lat = Math.round(latitude * 10) / 10, lon = Math.round(longitude * 10) / 10;
  if (!w.enabled || !w.auto || w.lat !== lat || w.lon !== lon) { Object.assign(w, { enabled: true, auto: true, lat, lon, place: '' }); saveSettings(); fetchWeather(true); refresh(); }
  const name = await placeName(latitude, longitude);
  if (name && w.auto && w.lat === lat && w.lon === lon && name !== w.place) { w.place = name; saveSettings(); refresh(); }
}

// After "Use my location" was chosen once: look again when Compass opens, and at most every half hour. Never makes the browser ask.
async function follow() {
  const w = settings.weather;
  if (!helper.on || !w.enabled || !w.auto || document.hidden || Date.now() - looked < EVERY || !navigator.geolocation) return;
  looked = Date.now();
  try { if ((await navigator.permissions.query({ name: 'geolocation' })).state !== 'granted') return; } catch { return; }
  navigator.geolocation.getCurrentPosition((p) => { if (w.enabled && w.auto) arrive(p.coords); }, () => { /* keep the last name */ }, { timeout: 20000, maximumAge: 10 * 60 * 1000 });
}

export function initPlace() {
  const w = settings.weather;
  if (w.place === OLD) { w.place = ''; w.auto = true; saveSettings(); refresh(); }
  onHelperChange(follow);
}
