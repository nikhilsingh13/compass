// The living scene, with your task, the time and the weather in the corner. The full screen button starts it, on every device and however you hold it; turning the phone sideways on Today does too.
// A tap (or moving the mouse) brings four buttons for a moment: pause, done, music and back to Compass. Back, Escape and turning the phone upright leave it as well.
// The page tells the phone app with the event "compass-sideways" { on, awake }, so that it hides its bars and keeps the screen on while the timer runs.
import { $, el, button, icon } from '../../ui/dom.js';
import { settings } from '../../core/settings.js';
import { onChange } from '../../core/state.js';
import { byId, markDone } from '../../core/model.js';
import { currentPage, onNavigate } from '../../core/router.js';
import { sunAt, moonAt } from '../../core/astro.js';
import { landOf, skyOf, partOfDay } from '../../core/surroundings.js';
import { weatherNow, weatherReady, weatherText, fetchWeather, onWeatherChange } from '../../connectors/weather.js';
import { sunTimes, moonPath } from '../sky.js';
import { timerNow, startOrPause, stopFocus, focusOn, onFocusChange } from '../focus/timer.js';
import { musicNow, toggleMusic } from '../focus/music.js';
import { taskNow } from '../../pages/now.js';
import { show, change, hide, resize } from './world.js';

const SHOWN = 5000;                              // how long the buttons stay
let box = null, title, line, buttons, begin, tick = 0, fade = 0, left = false, asked = false, told = '';      // left: you left it while sideways. asked: the button started it

const phoneSideways = () => innerWidth > innerHeight && innerHeight <= 500 && matchMedia('(pointer: coarse)').matches;
const busy = () => !!document.querySelector('dialog[open]') || /^(input|textarea|select)$/i.test(document.activeElement?.tagName || '');

function state() {
  const { lat, lon } = settings.weather, real = weatherReady(), w = weatherNow(), wx = skyOf(w?.code), { now, up, down } = sunTimes(), time = partOfDay(now, up, down);
  const { land, meet, aurora } = landOf(real ? lat : null, real ? lon : null, wx === 'snow', w?.height), t = Date.now();
  const at = time === 'night' ? (real ? moonAt(t, lat, lon) : { height: 40, side: 20 }) : (real ? sunAt(t, lat, lon) : { height: time === 'day' ? 40 : 2, side: 20 });
  const x = 446 + Math.max(-1, Math.min(1, at.side / 120)) * 230, y = time === 'dawn' || time === 'dusk' ? 206 : 178 - Math.min(1, Math.max(0, at.height) / 45) * 104;
  // In steps, so the land is not painted again for every minute
  const orb = time === 'night' && at.height <= 0 ? null : { x: Math.round(x / 12) * 12, y: Math.round(y / 8) * 8, lit: time === 'night' ? moonPath(17) : '' };
  const degrees = w && (settings.weather.units === 'F' ? (w.temp - 32) / 1.8 : w.temp);
  return [{ land, time, wx, cold: wx === 'snow' || (w != null && degrees <= 3), aurora, orb }, meet];
}

function task() { const f = timerNow(); return (f.begun && byId(f.task)) || taskNow(); }
const minutes = (s) => (s < 60 ? 'less than a minute' : `${Math.ceil(s / 60)} min`);
function words() {
  const f = timerNow(), t = task(), w = weatherNow(), m = musicNow(), d = new Date();
  title.textContent = f.running && f.rest ? 'Break' : t ? t.title : 'Nothing planned';
  const time = f.running ? `${minutes(f.left)} left` : f.begun && !f.rest ? `Paused, ${minutes(f.left)} left` : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  line.textContent = [time, w && `${Math.round(w.temp)}°, ${weatherText(w.code).toLowerCase()}`.replace('-', '−'), m.chosen !== 'off' && `♪ ${m.chosen}${m.on ? '' : ' when you focus'}`].filter(Boolean).join(' · ');
  const label = f.running ? 'Pause' : f.begun ? 'Go on' : 'Begin';
  if (begin.title !== label) { begin.title = label; begin.setAttribute('aria-label', label); begin.replaceChildren(icon(f.running ? 'pause' : 'play')); }
  buttons.children[1].hidden = !t || (f.running && f.rest);
  buttons.children[2].setAttribute('aria-pressed', String(m.chosen !== 'off'));
  tell(true, f.running);
}
function tell(on, awake) {
  const detail = { on, awake: on && awake }, now = JSON.stringify(detail);
  if (now !== told) { told = now; window.dispatchEvent(new CustomEvent('compass-sideways', { detail })); }
}
function touched() { box.classList.add('touched'); clearTimeout(fade); fade = setTimeout(() => box?.classList.remove('touched'), SHOWN); }

function open() {
  box = el('section', 'sideways'); box.setAttribute('aria-label', 'Your surroundings');
  const canvas = el('canvas'), corner = el('div', 'corner'), round = (name, label, fn) => { const b = button('', () => { fn(); if (box) words(); }, 'icon'); b.title = label; b.setAttribute('aria-label', label); b.append(icon(name)); return b; };
  canvas.setAttribute('aria-hidden', 'true');
  title = el('p', 'what'); line = el('p', 'how'); buttons = el('div', 'acts');
  begin = round('play', '', () => { const f = timerNow(), t = taskNow(); if (f.begun || !t) startOrPause(); else focusOn(t.id); });
  buttons.append(begin, round('tick', 'Done', () => { const t = task(); if (!t) return; if (timerNow().begun) stopFocus(); markDone(t, true); }), round('music', 'Sound', toggleMusic), round('leave', 'Back to Compass', leaveSideways));
  // The first tap only brings the buttons, so a stray finger never finishes a task
  box.addEventListener('click', (e) => { if (!box.classList.contains('touched')) { e.stopPropagation(); e.preventDefault(); } touched(); }, true);
  box.addEventListener('focusin', touched); box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') touched(); });
  corner.append(title, line, buttons); box.append(canvas, corner); document.body.append(box); document.body.classList.add('is-sideways');
  show(canvas); change(...state()); words(); fetchWeather();
  tick = setInterval(() => { words(); change(...state()); fetchWeather(); }, 5000);
}
function close() {
  if (!box) return;
  asked = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  clearInterval(tick); clearTimeout(fade); hide(); box.remove(); box = null; document.body.classList.remove('is-sideways'); tell(false, false);
}
function check() {
  const sideways = phoneSideways();
  if (!sideways) left = false;                   // turned back: next time it comes again
  const want = asked || (settings.now.scene && sideways && !left && currentPage() === 'today' && (box || !busy()));
  if (want && !box) open(); else if (!want) close(); else if (box) resize();
}
function start() {
  asked = true; left = false; check();
  if (!window.CompassPhone) document.documentElement.requestFullscreen?.().catch(() => {});      // the phone app hides its own bars
}
// For the Back button of the phone and Escape. True when there was something to leave.
export function leaveSideways() { if (!box) return false; left = true; close(); return true; }

export function initSideways() {
  const update = () => { if (box) { words(); change(...state()); } };
  $('btn-full').onclick = start;
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && asked) leaveSideways(); });      // Escape in a browser only leaves full screen
  addEventListener('resize', check); onNavigate(() => { if (box) asked = false; check(); }); onFocusChange(update); onWeatherChange(update); onChange(update);
  addEventListener('compass-back', (e) => { if (leaveSideways()) e.preventDefault(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') leaveSideways(); });
  check();
}
