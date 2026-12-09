// Connector: weather, sunrise and sunset from Open-Meteo (free, no account). Only runs if you switch it on.
// This file has the data (fetching, caching) and the Settings pane. The rail draws the widgets.
import { el, button, note, field, checkRow } from '../ui/dom.js';
import { addForm } from '../ui/widgets.js';
import { settings, saveSettings } from '../core/settings.js';
import { readJSON, writeJSON } from '../core/storage.js';
import { refresh } from '../core/router.js';

const KEY = 'compass.weather';
let wx = readJSON(KEY, null), busy = false, errAt = 0, err = '';
const listeners = [];
export const onWeatherChange = (fn) => listeners.push(fn);

export const weatherReady = () => settings.weather.enabled && settings.weather.lat != null;
const wxKey = () => `${settings.weather.lat},${settings.weather.lon},${settings.weather.units}`;
const fresh = () => wx && wx.key === wxKey();
export const weatherNow = () => (fresh() ? wx : null);       // the cached reading for the current place, or null
export const weatherError = () => err;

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
    wx = { at: Date.now(), key: wxKey(), temp: j.current.temperature_2m, code: j.current.weather_code,
      hi: j.daily.temperature_2m_max[0], lo: j.daily.temperature_2m_min[0], sunrise: j.daily.sunrise[0], sunset: j.daily.sunset[0] };
    writeJSON(KEY, wx);
  } catch (e) { err = e.message || 'failed'; errAt = Date.now(); }
  finally { busy = false; listeners.forEach((fn) => fn()); }
}

function pane(p) {
  const w = settings.weather, msg = note('');
  const choose = (lat, lon, place) => { w.lat = lat; w.lon = lon; w.place = place; saveSettings(); fetchWeather(true); refresh(); };
  p.append(checkRow('Turn on weather (sends a rounded location, about 10 km, and your IP address to open-meteo.com)', w.enabled,
    (v) => { w.enabled = v; saveSettings(); refresh(); if (v) fetchWeather(true); }));
  p.append(note(w.lat != null ? `Location: ${w.place || 'Current location'} (${w.lat}, ${w.lon})` : 'Location: not set yet.'));

  const controls = el('div', 'controls');
  controls.append(button('Use my location', () => {
    if (!navigator.geolocation) { msg.textContent = 'This browser cannot share a location.'; return; }
    msg.textContent = 'Asking the browser for your location…';
    navigator.geolocation.getCurrentPosition(
      (pos) => choose(Math.round(pos.coords.latitude * 10) / 10, Math.round(pos.coords.longitude * 10) / 10, 'Current location'),
      (e) => { msg.textContent = 'Could not get a location: ' + e.message; }, { timeout: 10000 });
  }));
  p.append(controls);

  const results = el('div', 'presets');
  const search = addForm('wx-city', 'Or search a city, press Enter', async (name) => {
    msg.textContent = 'Searching…';
    try {
      const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name, count: '5', language: 'en', format: 'json' }));
      const j = await r.json();
      results.replaceChildren();
      if (!j.results || !j.results.length) { msg.textContent = 'No city found.'; return; }
      msg.textContent = 'Pick one:';
      j.results.forEach((x) => results.append(button([x.name, x.admin1, x.country].filter(Boolean).join(', '),
        () => choose(Math.round(x.latitude * 100) / 100, Math.round(x.longitude * 100) / 100, x.name))));
    } catch (e) { msg.textContent = 'Search failed: ' + e.message; }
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
