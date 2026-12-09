// The right-hand panel ("Conditions"): everything that comes from somewhere else (weather, daylight, sleep).
// Shown on every page. Collapsed, it stays as a strip of icons; clicking one only opens the panel.
import { $, el, button } from '../ui/dom.js';
import { settings } from '../core/settings.js';
import { todayStr } from '../core/dates.js';
import { go } from '../core/router.js';
import { CONNECTORS, metricFrom } from '../connectors/index.js';
import { weatherReady, weatherNow, weatherError, weatherText, daylight, fetchWeather, onWeatherChange } from '../connectors/weather.js';
import { openSettings } from '../pages/settings.js';

function widget(title, source, onClick) {
  const w = el('div', 'widget' + (onClick ? ' click' : ''));
  const h = el('div', 'wh'); h.append(el('span', 'k', title), el('span', 'src', source));
  w.append(h);
  if (onClick) w.onclick = onClick;
  return w;
}

export function refreshRail() {
  const rail = $('side-right'), today = todayStr(), show = settings.now;
  fetchWeather();

  const hide = button('›', null, 'collapse');
  hide.dataset.panel = 'right'; hide.dataset.open = '0'; hide.title = 'Hide this panel'; hide.setAttribute('aria-label', 'Hide right panel');
  const strip = el('div', 'strip');
  const stripBtn = (icon, title, small) => {
    const b = button(icon); b.title = title; b.setAttribute('aria-label', 'Open the panel: ' + title);
    if (small) b.append(el('small', null, small));
    b.dataset.panel = 'right'; b.dataset.open = '1';
    strip.append(b);
  };
  rail.replaceChildren(hide, strip, el('h3', 'rail-title', 'Conditions'));

  if (show.weather) {
    const wx = weatherNow();
    stripBtn('☁', 'Weather', weatherReady() && wx ? Math.round(wx.temp) + '°' : '');
    const w = widget('Weather', 'Open-Meteo', () => openSettings('weather'));
    if (!weatherReady()) w.append(el('div', 'wbig muted', 'Not set up'), el('div', 'muted', 'Click to choose a location'));
    else if (wx) w.append(el('div', 'wbig', `${Math.round(wx.temp)}°${settings.weather.units}`), el('div', null, weatherText(wx.code)),
      el('div', 'muted', `Today ${Math.round(wx.lo)}° to ${Math.round(wx.hi)}°`));
    else w.append(el('div', 'muted', weatherError() ? 'Unavailable right now' : 'Loading…'));
    rail.append(w);
  }

  const dl = show.daylight && daylight();
  if (dl) {
    stripBtn('☀', 'Daylight', dl.text);
    const w = widget('Daylight', 'Open-Meteo');
    w.append(el('div', 'wbig', dl.text), el('div', 'muted', `Sunrise ${dl.up} · Sunset ${dl.down}`));
    rail.append(w);
  }

  if (show.sleep) {
    const hours = metricFrom(today, 'sleep.hours'), score = metricFrom(today, 'sleep.score'), quality = metricFrom(today, 'sleep.quality');
    stripBtn('☾', 'Sleep', hours ? hours.v + 'h' : '');
    const w = widget('Sleep', hours ? hours.by : 'no source yet', () => go('daily'));
    if (hours) w.append(el('div', 'wbig', `${hours.v} h`), el('div', 'muted', score ? `Score ${score.v}/100` : quality ? `Quality ${quality.v}/5` : 'Click for daily data'));
    else w.append(el('div', 'wbig muted', 'No data yet'), el('div', 'muted', 'Click to see what is needed'));
    rail.append(w);
  }

  const planned = CONNECTORS.filter((c) => c.status() === 'planned');
  stripBtn('⋯', 'More connectors');
  const more = widget('More connectors', 'Settings', () => openSettings(planned[0].id));
  more.classList.add('soft');
  more.append(el('div', 'muted', planned.map((c) => c.name.split(' (')[0]).join(', ') + ' are planned. Click to see what each needs.'));
  rail.append(more);
}

export function initRail() { onWeatherChange(refreshRail); }
