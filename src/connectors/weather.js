// Connector: weather, sunrise and sunset from Open-Meteo (free, no account). Only runs if you switch it on.
// This file has the data (fetching, caching) and the Settings pane. features/conditions.js draws it.
import { el, button, note, field, checkRow } from '../ui/dom.js';
import { addForm } from '../ui/widgets.js';
import { settings, saveSettings } from '../core/settings.js';
import { readJSON, writeJSON } from '../core/storage.js';
import { refresh } from '../core/router.js';
import { arrive, phone } from './place.js';

const KEY = 'compass.weather';
const whole = (w) => !!w && [w.temp, w.code, w.hi, w.lo].every(Number.isFinite) && [w.sunrise, w.sunset].every((t) => typeof t === 'string');      // a damaged answer must not stop Compass
let wx = readJSON(KEY, null), busy = false, errAt = 0, err = '';
if (!whole(wx)) wx = null;
const listeners = [];
let lastMsg = '', msgEl = null;   // the last status line of the pane; kept here so a redraw of the page cannot wipe it
export const onWeatherChange = (fn) => listeners.push(fn);

export const weatherReady = () => settings.weather.enabled && settings.weather.lat != null;
const wxKey = () => `${settings.weather.lat},${settings.weather.lon},${settings.weather.units}`;
const fresh = () => wx && wx.key === wxKey();
export const weatherNow = () => (fresh() ? wx : null);       // the cached reading for the current place, or null

export function weatherText(c) {
  if (c === 0) return 'Clear'; if (c === 1) return 'Mostly clear'; if (c === 2) return 'Partly cloudy'; if (c === 3) return 'Overcast';
  if (c === 45 || c === 48) return 'Fog'; if (c >= 51 && c <= 57) return 'Drizzle'; if (c >= 61 && c <= 67) return 'Rain';
  if (c >= 71 && c <= 77) return 'Snow'; if (c >= 80 && c <= 82) return 'Showers'; if (c === 85 || c === 86) return 'Snow showers';
  if (c >= 95) return 'Thunderstorm'; return 'Weather';
}

export function daylight() {
  if (!fresh()) return null;
  const ms = new Date(wx.sunset) - new Date(wx.sunrise);
  if (!(ms > 0)) return null;
  return { text: `${Math.floor(ms / 3600000)}h ${Math.round((ms % 3600000) / 60000)}m`, up: wx.sunrise.slice(11, 16), down: wx.sunset.slice(11, 16) };
}

export async function fetchWeather(force) {
  if (!weatherReady() || busy) return;
  if (!force) {
    if (fresh() && Date.now() - wx.at < 30 * 60 * 1000) return;
    if (Date.now() - errAt < 5 * 60 * 1000) return;
  }
  busy = true; err = '';
  try {
    const u = new URL('https://api.open-meteo.com/v1/forecast');
    u.search = new URLSearchParams({
      latitude: settings.weather.lat, longitude: settings.weather.lon,
      current: 'temperature_2m,weather_code', daily: 'sunrise,sunset,temperature_2m_max,temperature_2m_min',
      timezone: 'auto', forecast_days: '1', temperature_unit: settings.weather.units === 'F' ? 'fahrenheit' : 'celsius',
    });
    const r = await fetch(u);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    const got = { at: Date.now(), key: wxKey(), temp: j.current.temperature_2m, code: j.current.weather_code,
      hi: j.daily.temperature_2m_max[0], lo: j.daily.temperature_2m_min[0], sunrise: j.daily.sunrise[0], sunset: j.daily.sunset[0], height: Number.isFinite(j.elevation) ? j.elevation : 0 };
    if (!whole(got)) throw new Error('unexpected answer');
    wx = got; writeJSON(KEY, wx);
  } catch (e) { err = e.message || 'failed'; errAt = Date.now(); }
  finally { busy = false; listeners.forEach((fn) => fn()); }
}

// Turn the browser's location error into something you can act on.
function locationProblem(e) {
  const how = {
    1: 'Location is blocked for this site. Allow it in the browser or phone settings (on iPhone: Settings, Privacy & Security, Location Services, then your browser).',
    2: 'The device could not work out where you are. Check Location Services is on and you have a signal.',
    3: 'Getting the location took too long.',
  }[e && e.code] || 'The browser could not share a location.';
  return `${how} You can always search your city below instead.${e && e.message ? ` (Browser said: ${e.message})` : ''}`;
}

function pane(p) {
  const w = settings.weather, msg = note(lastMsg);
  msgEl = msg;
  const say = (t) => { lastMsg = t; if (msgEl) msgEl.textContent = t; };   // writes to the pane that is on screen now
  const choose = (lat, lon, place) => { w.lat = lat; w.lon = lon; w.place = place; w.auto = false; w.enabled = true; saveSettings(); fetchWeather(true); refresh(); };
  p.append(checkRow('Turn on weather (sends a rounded location, about 10 km, and your IP address to open-meteo.com)', w.enabled,
    (v) => { w.enabled = v; saveSettings(); refresh(); if (v) fetchWeather(true); }));
  p.append(note(w.lat != null ? `Location: ${w.place || 'your location'} (${w.lat}, ${w.lon})` : 'Location: not set yet.'));

  if (w.auto && phone) p.append(note('With "Use my location", Android turns your approximate position into the name of the city. It may ask Google for that.'));
  else if (w.auto) {
    const credit = note('With "Use my location", the helper on your computer asks OpenStreetMap for the name of the place, with your position rounded to about 100 m. Place names © '), a = el('a', null, 'OpenStreetMap contributors');
    a.href = 'https://www.openstreetmap.org/copyright'; a.target = '_blank'; a.rel = 'noopener';
    credit.append(a, '.'); p.append(credit);
  }
  const controls = el('div', 'controls');
  controls.append(button('Use my location', () => {
    if (!navigator.geolocation) { say('This browser cannot share a location. Search your city below instead.'); return; }
    say('Asking the browser for your location… (allow it when asked)');
    navigator.geolocation.getCurrentPosition(
      (pos) => { say(''); arrive(pos.coords); },
      (e) => say(locationProblem(e)), { timeout: 20000, maximumAge: 10 * 60 * 1000 });
  }));
  p.append(controls);

  const results = el('div', 'presets');
  const search = addForm('wx-city', 'Or search a city, press Enter', async (name) => {
    say('Searching…');
    try {
      const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name, count: '5', language: 'en', format: 'json' }));
      const j = await r.json();
      results.replaceChildren();
      if (!j.results || !j.results.length) { say('No city found.'); return; }
      say('Pick one:');
      j.results.forEach((x) => results.append(button([x.name, x.admin1, x.country].filter(Boolean).join(', '),
        () => choose(Math.round(x.latitude * 100) / 100, Math.round(x.longitude * 100) / 100, x.name))));
    } catch (e) { say('Search failed: ' + e.message); }
  });
  p.append(search, msg, results);

  const unit = el('select');
  unit.append(new Option('Celsius', 'C'), new Option('Fahrenheit', 'F')); unit.value = w.units;
  unit.onchange = () => { w.units = unit.value; saveSettings(); fetchWeather(true); refresh(); };
  p.append(field('Temperature unit', unit));

  if (weatherReady()) {
    const dl = daylight();
    p.append(el('h3', null, 'Right now'));
    p.append(el('p', null, fresh()
      ? `${Math.round(wx.temp)}°${w.units}, ${weatherText(wx.code)}. Today ${Math.round(wx.lo)}° to ${Math.round(wx.hi)}°.${dl ? ` Daylight ${dl.text} (${dl.up} to ${dl.down}).` : ''}`
      : (err ? 'Could not load: ' + err : 'Loading…')));
    p.append(button('Refresh now', () => fetchWeather(true)));
  }
}

export const weather = {
  id: 'weather', name: 'Weather (Open-Meteo)', kind: 'snapshot', provides: [],
  blurb: 'Temperature, conditions, sunrise, sunset and daylight length for your location. Free, no account.',
  status: () => (weatherReady() ? 'on' : 'off'),
  pane,
};
