// The focus timer in the left panel (pomodoro): focus, break, long break, with a beep and a notification.
import { $ } from '../../ui/dom.js';
import { state } from '../../core/state.js';
import { recordSession } from '../../core/model.js';
import { todayStr, mmss } from '../../core/dates.js';
import { LEN, CFG } from './config.js';
import { audio } from './audio.js';
import { syncMusic } from './music.js';

const pomo = { mode: 'focus', running: false, endAt: 0, left: LEN.focus * 60, done: 0 };
let ticker = null;

const isFocusing = () => pomo.running && pomo.mode === 'focus';
const secondsLeft = () => (pomo.running ? Math.max(0, Math.ceil((pomo.endAt - Date.now()) / 1000)) : pomo.left);
function modeLen() { return (pomo.mode === 'focus' ? LEN.focus : pomo.done % CFG.every === 0 && pomo.done ? LEN.long : LEN.short) * 60; }

function draw() {
  const s = secondsLeft();
  $('pomo-time').textContent = mmss(s);
  $('strip-time').textContent = pomo.running ? mmss(s) : '';
  $('pomo-mode').textContent = pomo.mode === 'focus' ? 'Focus' : 'Break';
  $('pomo').classList.toggle('on-break', pomo.mode !== 'focus');
  $('pomo-start').textContent = pomo.running ? 'Pause' : 'Start';
  document.title = pomo.running ? `${mmss(s)} · Compass` : 'Compass';
  const mine = state.sessions.filter((x) => x.date === todayStr());
  $('pomo-stats').textContent = mine.length
    ? `Today: ${mine.length}/${CFG.daily} sessions, ${mine.reduce((a, x) => a + x.minutes, 0)} min focused`
    : `No focus sessions yet today (goal: ${CFG.daily}).`;
}
const redraw = () => { draw(); syncMusic(isFocusing()); };
function halt() { pomo.running = false; clearInterval(ticker); }
function switchMode() { pomo.mode = pomo.mode === 'focus' ? 'break' : 'focus'; pomo.left = modeLen(); }

function fillTasks() {
  const sel = $('pomo-task'), cur = sel.value;
  sel.replaceChildren(new Option('Focus on: (any task)', ''));
  state.tasks.filter((t) => !t.done).forEach((t) => sel.append(new Option(t.title.slice(0, 60), t.id)));
  sel.value = [...sel.options].some((o) => o.value === cur) ? cur : '';
}

function beep() {
  try {
    const ctx = audio();
    [0, 0.25, 0.5].forEach((d) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; g.gain.value = 0.15;
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.15);
    });
  } catch {}
}

function finish() {
  halt();
  if (pomo.mode === 'focus') { pomo.done += 1; recordSession(LEN.focus, $('pomo-task').value); }
  beep();
  const msg = pomo.mode === 'focus' ? 'Focus session done. Take a break.' : 'Break over. Ready when you are.';
  if ('Notification' in window && Notification.permission === 'granted') new Notification('Compass', { body: msg });
  switchMode(); redraw();
  if (CFG.autostart) start();
}

function start() {
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  pomo.running = true; pomo.endAt = Date.now() + pomo.left * 1000;
  clearInterval(ticker); ticker = setInterval(() => { if (Date.now() >= pomo.endAt) finish(); else draw(); }, 250);
  redraw();
}

export function initTimer() {
  $('pomo-start').onclick = () => {
    if (pomo.running) { pomo.left = Math.max(1, Math.ceil((pomo.endAt - Date.now()) / 1000)); halt(); redraw(); }
    else start();
  };
  $('pomo-reset').onclick = () => { halt(); pomo.left = modeLen(); redraw(); };
  $('pomo-skip').onclick = () => { halt(); switchMode(); redraw(); };
}

export function refreshTimer() { fillTasks(); draw(); }
// "Focus on this" from the Now page.
export function focusOn(taskId) { fillTasks(); $('pomo-task').value = taskId; if (!pomo.running) start(); }
// After the lengths are changed in settings.
export function applyFocusConfig() { if (!pomo.running) pomo.left = modeLen(); }
