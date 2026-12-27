// Light, dark or automatic (by daylight, the default), full screen, and redrawing the sky as time passes.
import { $, el, button, icon } from '../ui/dom.js';
import { onNavigate } from '../core/router.js';
import { onWeatherChange } from '../connectors/weather.js';
import { initSky, drawSky, sunTimes } from './sky.js';

const KEY = 'compass.look', CHOICES = [['auto', 'Auto, by daylight'], ['light', 'Light'], ['dark', 'Dark']];
let choice = localStorage.getItem(KEY);
if (!CHOICES.some(([k]) => k === choice)) choice = 'auto';

export function applyLook() {
  const dark = choice === 'dark' || (choice === 'auto' && !sunTimes().day);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  drawSky(dark);
}

function showMenu(open) { $('look-menu').hidden = !open; $('btn-theme').setAttribute('aria-expanded', String(open)); }
function pick(k) {
  choice = k;
  if (k === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, k);
  drawMenu(); applyLook();
}
function drawMenu() {
  $('btn-theme').replaceChildren(icon(choice));
  $('look-menu').replaceChildren(...CHOICES.map(([k, label]) => {
    const b = button('', () => { pick(k); showMenu(false); $('btn-theme').focus(); });
    b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(k === choice)); b.dataset.look = k;
    b.append(icon(k), el('span', null, label));
    return b;
  }));
}

export function initAppearance() {
  initSky(); drawMenu(); applyLook();
  $('btn-theme').onclick = (e) => { e.stopPropagation(); showMenu($('look-menu').hidden); };
  document.addEventListener('click', (e) => { if (!e.target.closest('#look-menu')) showMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('look-menu').hidden) { showMenu(false); $('btn-theme').focus(); e.stopImmediatePropagation(); } });
  $('btn-full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  onWeatherChange(applyLook);
  onNavigate((page) => { document.body.dataset.page = page; applyLook(); });
  window.addEventListener('resize', applyLook);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) applyLook(); });
  setInterval(applyLook, 60000);
}
