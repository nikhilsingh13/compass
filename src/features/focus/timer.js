// The focus timer (pomodoro), shown in the left bar: focus, break, long break, with a beep and a notification.
// Every minute you focus counts: stopping early, skipping, or switching task saves the minutes so far.
// The timer is remembered in the browser, so a reload (or the phone closing the tab) does not lose it.
import { $ } from '../../ui/dom.js';
import { state } from '../../core/state.js';
import { activeTasks } from '../../core/archive.js';
import { recordSession, byId } from '../../core/model.js';
import { readJSON, writeJSON } from '../../core/storage.js';
import { todayStr, mmss } from '../../core/dates.js';
import { LEN, CFG } from './config.js';
import { audio } from './audio.js';
import { syncMusic } from './music.js';

const KEY = 'compass.pomo';
// spent = focus milliseconds banked before the current run; runAt = when the current run started.
const pomo = { mode: 'focus', running: false, endAt: 0, left: LEN.focus * 60, done: 0, task: '', spent: 0, runAt: 0,
  ...readJSON(KEY, {}) };
let ticker = null, lastMinute = -1;
const listeners = [];
export const onFocusChange = (fn) => listeners.push(fn);

const save = () => writeJSON(KEY, pomo);
const isFocusing = () => pomo.running && pomo.mode === 'focus';
const secondsLeft = () => (pomo.running ? Math.max(0, Math.ceil((pomo.endAt - Date.now()) / 1000)) : pomo.left);
const focusedMs = () => pomo.spent + (isFocusing() ? Date.now() - pomo.runAt : 0);
function modeLen() { return (pomo.mode === 'focus' ? LEN.focus : pomo.done % CFG.every === 0 && pomo.done ? LEN.long : LEN.short) * 60; }

// What the Today page needs to know: which task, running or paused, minutes focused so far.
export function focusStatus() {
  const minutes = Math.floor(focusedMs() / 60000);
  return { task: pomo.task, focusing: isFocusing(), paused: !pomo.running && pomo.mode === 'focus' && pomo.spent > 0, minutes };
}

// For the living scene: seconds left, focus or break, running or not.
export const timerNow = () => ({ left: secondsLeft(), rest: pomo.mode !== 'focus', running: pomo.running, begun: pomo.running || pomo.spent > 0 || pomo.left < modeLen(), task: pomo.task });

function draw() {
  const s = secondsLeft();
  $('pomo-time').textContent = $('strip-time').textContent = mmss(s);
  $('pomo-mode').textContent = pomo.mode === 'focus' ? 'Focus' : 'Break';
  $('pomo').classList.toggle('on-break', pomo.mode !== 'focus');
  $('pomo-skip').textContent = pomo.mode === 'focus' ? 'Break' : 'Focus';
  $('pomo-start').textContent = pomo.running ? 'Pause' : 'Start';
  document.title = pomo.running ? `${mmss(s)} · Compass` : 'Compass';
  const mine = state.sessions.filter((x) => x.date === todayStr());
  $('pomo-stats').textContent = mine.length
    ? `Today: ${mine.length}/${CFG.daily} sessions, ${mine.reduce((a, x) => a + x.minutes, 0)} min focused`
    : `Goal today: ${CFG.daily} sessions`;
  const m = Math.floor(focusedMs() / 60000);
  if (m !== lastMinute) { lastMinute = m; listeners.forEach((fn) => fn()); }
}
// After any change: remember it, redraw, tell the Today page.
const changed = () => { save(); draw(); listeners.forEach((fn) => fn()); syncMusic(isFocusing()); };

function halt() {
  if (isFocusing()) pomo.spent += Date.now() - pomo.runAt;
  pomo.running = false; clearInterval(ticker);
}
// Save the focus minutes so far (if at least one) to the task, and start counting again from zero.
function bank(ms = focusedMs()) {
  const minutes = Math.round(ms / 60000);
  if (minutes >= 1) recordSession(minutes, pomo.task);
  pomo.spent = 0; pomo.runAt = Date.now();
}
function switchMode() { pomo.mode = pomo.mode === 'focus' ? 'break' : 'focus'; pomo.left = modeLen(); }

// The task menu: today's plan (due today or overdue), plus the task being focused on.
function fillTasks() {
  const sel = $('pomo-task'), today = todayStr();
  const list = activeTasks().filter((t) => !t.done && t.due && t.due <= today);
  const cur = byId(pomo.task);
  if (cur && !list.includes(cur)) list.unshift(cur);
  sel.replaceChildren(new Option('Any task', ''));
  list.forEach((t) => sel.append(new Option(t.title.slice(0, 60), t.id)));
  sel.value = cur ? cur.id : '';
}
function setTask(id) {
  if (id === pomo.task) return;
  if (pomo.mode === 'focus') bank();          // minutes so far belong to the task you were on
  pomo.task = id;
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

// Time is up. `late` = it ran out while the page was closed: save it quietly, no beep.
function finish(late) {
  const wasFocus = pomo.mode === 'focus';
  if (wasFocus) { pomo.spent += pomo.endAt - pomo.runAt; pomo.done += 1; }
  pomo.running = false; clearInterval(ticker);
  if (wasFocus) bank(pomo.spent);
  if (!late) {
    beep();
    const msg = wasFocus ? 'Focus session done. Take a break.' : 'Break over. Ready when you are.';
    if ('Notification' in window && Notification.permission === 'granted') new Notification('Compass', { body: msg });
  }
  switchMode(); changed();
  if (CFG.autostart && !late) start();
}

function tick() { clearInterval(ticker); ticker = setInterval(() => { if (Date.now() >= pomo.endAt) finish(false); else draw(); }, 250); }
function start() {
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  pomo.running = true; pomo.endAt = Date.now() + pomo.left * 1000; pomo.runAt = Date.now();
  tick(); changed();
}

// Stop: save the minutes focused, and set the timer back to a fresh focus session.
export function stopFocus() {
  halt();
  if (pomo.mode === 'focus') bank();
  pomo.mode = 'focus'; pomo.left = modeLen();
  changed();
}

export function startOrPause() {
  if (pomo.running) { pomo.left = Math.max(1, Math.ceil((pomo.endAt - Date.now()) / 1000)); halt(); changed(); }
  else start();
}

export function initTimer() {
  $('pomo-start').onclick = startOrPause;
  $('pomo-reset').onclick = stopFocus;
  $('pomo-skip').onclick = () => { halt(); if (pomo.mode === 'focus') bank(); switchMode(); changed(); };
  $('pomo-task').onchange = () => { setTask($('pomo-task').value); changed(); };
  // Pick up where the last page left off.
  if (pomo.running) { if (Date.now() >= pomo.endAt) finish(true); else tick(); }
}

export function refreshTimer() { fillTasks(); draw(); }
// "Start" on the Today page: always a focus session (never a break), on this task.
// minutes: a length for this session only (from the advice), when nothing is under way yet.
export function focusOn(taskId, minutes) {
  setTask(taskId);
  if (pomo.mode !== 'focus') { halt(); pomo.mode = 'focus'; pomo.left = modeLen(); }
  if (minutes && !pomo.running && !pomo.spent) pomo.left = minutes * 60;
  fillTasks();
  if (!pomo.running) start(); else changed();
}
// After the lengths are changed in settings.
export function applyFocusConfig() { if (!pomo.running) { pomo.left = modeLen(); save(); } }
