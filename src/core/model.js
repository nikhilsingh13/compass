// What you can DO to your data. Pages call these instead of editing arrays themselves.
// Each one changes the data, then saves and redraws (commit), unless a comment says otherwise.
import { untick } from './markdown.js';
import { state, commit, persist, notify } from './state.js';
import { activeTasks, activeDirections } from './archive.js';
import { db } from '../db/db.js';
import { todayStr, ymd } from './dates.js';
import { cleanRule, nextAfter } from './repeat.js';
import { combined, nameKey } from './doubles.js';
import { cleanOwn } from './own-blocks.js';
import { cleanBlock, NO_BLOCK, LENGTH, toMinutes, toTime } from './blocks.js';

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const byId = (id) => state.tasks.find((t) => t.id === id);
export const goalById = (id) => state.goals.find((g) => g.id === id);
export const directionById = (id) => state.directions.find((d) => d.id === id);
export const tasksOn = (date) => activeTasks().filter((t) => t.due === date);

// Remember WHEN a task was finished, so later we can see how many you finish on which days.
function setDone(t, value) {
  if (t.done === value) return;
  t.done = value;
  t.completedAt = value ? new Date().toISOString() : null;
}

export function addTask(title, due, goalId) {
  title = title.trim();
  if (!title) return;
  state.tasks.push({ id: newId(), title, notes: '', due: due || null, goalId: goalId || null, done: false, starred: false, repeat: null, created: new Date().toISOString() });
  commit();
}
// Finishing a repeating task keeps a finished copy (so your history shows it) and moves the task itself to its next date.
function finishRepeating(t, day = todayStr()) {
  const now = new Date().toISOString();
  state.tasks.push({ id: newId(), title: t.title, notes: t.notes || '', due: t.due, ...cleanBlock(t), goalId: t.goalId, done: true, completedAt: now,
    starred: !!t.starred, repeat: null, created: now });
  if (t.repeat === 'monthly' && t.due) t.repeat = 'monthly:' + Number(t.due.slice(8));   // older rule: remember the day
  t.due = nextAfter(t.repeat, t.due, day) || t.due;
  t.notes = untick(t.notes);                             // next time the list starts fresh
}
export function markDone(t, value) {
  if (value && t.repeat) finishRepeating(t); else setDone(t, value);
  commit();
}
// Your watch or phone saw it: finished on that day, with what it saw written under your own notes. Of a repeating task the finished copy gets the words.
export function finishWith(t, words, at) {
  if (t.repeat) { finishRepeating(t, ymd(new Date(at))); t = state.tasks.at(-1); } else setDone(t, true);
  t.notes = [t.notes, words].filter(Boolean).join('\n\n'); t.completedAt = new Date(at).toISOString();
  commit();
}
// Your order for today: the lowest rank comes first.
const topRank = () => state.tasks.reduce((m, t) => (t.rank != null && t.rank < m ? t.rank : m), 0);
export function makeFirst(t) { t.rank = topRank() - 1; commit(); }
// The checked list from "What's on your mind?": today's new tasks go on top, in the order given. A task you already have is moved, not doubled.
export function addPlan(items) {
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const dates = { today: todayStr(), tomorrow: ymd(tomorrow), later: null }, start = topRank() - items.length;
  items.forEach(({ title, when, goalId, at }, i) => {
    title = String(title).trim();
    if (!title) return;
    let t = activeTasks().find((x) => !x.done && x.title.toLowerCase() === title.toLowerCase());
    if (!t) { t = { id: newId(), title, notes: '', due: null, goalId: null, done: false, starred: false, repeat: null, created: new Date().toISOString() }; state.tasks.push(t); }
    if (goalId) t.goalId = goalId;
    if (dates[when]) { t.due = dates[when]; t.rank = start + i; if (at) Object.assign(t, cleanBlock({ at, minutes: t.minutes, remind: t.remind })); }
  });
  commit();
}
// Puts tasks on a day, in the order given, before what is already there. With a time they become blocks, one after the other. A new title that you already have open and without a later date is moved, not doubled.
export function planDay(ids, date, title, at) {
  const list = ids.map(byId).filter(Boolean);
  if (title) {
    let t = activeTasks().find((x) => !x.done && !x.repeat && (!x.due || x.due <= todayStr()) && nameKey(x.title) === nameKey(title));
    if (!t) { t = { id: newId(), title, notes: '', due: null, goalId: null, done: false, starred: false, repeat: null, created: new Date().toISOString() }; state.tasks.push(t); }
    list.push(t);
  }
  const start = topRank() - list.length;
  let next = at ? toMinutes(at) : 0;
  list.forEach((t, i) => {
    t.due = date; t.rank = start + i;
    Object.assign(t, at && next < 1440 ? cleanBlock({ at: toTime(next), minutes: t.minutes || LENGTH, remind: t.remind }) : NO_BLOCK);      // an old time means nothing on a new day
    next += t.minutes || 0;
  });
  commit();
}
// Each list of ids becomes one task: the first stays and takes over what it misses, also the focus time. Returns a function that puts everything back.
export function mergeTasks(lists) {
  const before = [], gone = [], moved = new Map();
  lists.forEach((ids) => {
    const [keep, ...rest] = [...new Set(ids)].map(byId).filter(Boolean);
    if (!keep || !rest.length) return;
    const old = new Set(rest.map((t) => t.id));
    before.push({ ...keep }); gone.push(...rest);
    Object.assign(keep, combined([keep, ...rest]));
    state.sessions.forEach((s) => { if (old.has(s.task)) { moved.set(s.at, s.task); s.task = keep.id; } });
  });
  const ids = new Set(gone.map((t) => t.id));
  state.tasks = state.tasks.filter((t) => !ids.has(t.id));
  commit();
  return () => {
    before.forEach((b) => { const t = byId(b.id); if (t) Object.assign(t, { rank: null }, b); else state.tasks.push(b); });
    gone.forEach((t) => { if (!byId(t.id)) state.tasks.push(t); });
    state.sessions.forEach((s) => { if (moved.has(s.at)) s.task = moved.get(s.at); });
    commit();
  };
}
export function setNotes(t, notes) { t.notes = notes; commit(); }
export function toggleStar(t) { t.starred = !t.starred; commit(); }
export function moveTask(t, due) { t.due = due; if (!due) Object.assign(t, NO_BLOCK); commit(); }
// ---------- blocks of time ----------
// Made from the form: { name, date, at, minutes, days }. As a task it is due on the first of its days.
export function addTimedTask({ name, date, at, minutes, days }) {
  const list = days ? days.split(',').sort() : [], d = new Date(date + 'T12:00');
  while (list.length && !list.includes(String(d.getDay()))) d.setDate(d.getDate() + 1);
  state.tasks.push({ id: newId(), title: name.trim(), notes: '', due: ymd(d), goalId: null, done: false, starred: false, repeat: cleanRule(list.length === 7 ? 'daily' : list.length ? 'weekly:' + list.join(',') : null), created: new Date().toISOString(), ...cleanBlock({ at, minutes }) });
  commit();
}
export function saveOwn(what, old) {
  const b = cleanOwn({ skip: '', ...old, ...what, id: old?.id || newId() });
  if (!b) return;
  if (old) Object.assign(old, b); else state.blocks.push(b);
  commit();
}
export function skipOwn(b, date) { b.skip = [...b.skip.split(',').filter(Boolean), date].join(','); commit(); }
export function deleteOwn(b) { state.blocks = state.blocks.filter((x) => x.id !== b.id); commit(); }
// Moved or stretched in the calendar. Without a time it is a task for the whole day again.
export function moveBlock(t, due, at, minutes) { t.due = due; Object.assign(t, cleanBlock({ at, minutes: minutes || t.minutes, remind: t.remind })); commit(); }
export function updateTask(t, { title, due, notes, done, goalId, repeat, at = t.at, minutes = t.minutes, remind = t.remind, anchor = !!t.anchor }) {
  t.title = title.trim() || t.title;
  t.notes = notes; t.goalId = goalId || null; t.anchor = anchor;
  t.repeat = cleanRule(repeat);
  Object.assign(t, cleanBlock({ at, minutes, remind }));
  t.due = due || (t.repeat || t.at ? todayStr() : null);      // a repeating task and a block always have a date
  if (done && t.repeat && !t.done) finishRepeating(t); else setDone(t, done);
  commit();
}
export function deleteTask(id) { state.tasks = state.tasks.filter((t) => t.id !== id); commit(); }

export function addDirection(name) { const d = { id: newId(), name }; state.directions.push(d); commit(); return d; }
export function addGoal(directionId, name) { const g = { id: newId(), name, directionId }; state.goals.push(g); commit(); return g; }
export function renameDirection(d, name) { d.name = name; commit(); }
export function renameGoal(g, name) { g.name = name; commit(); }
export function deleteDirection(d) {
  state.directions = state.directions.filter((x) => x.id !== d.id);
  state.goals.forEach((g) => { if (g.directionId === d.id) g.directionId = null; });
  commit();
}
export function deleteGoal(g) {
  state.goals = state.goals.filter((x) => x.id !== g.id);
  state.tasks.forEach((t) => { if (t.goalId === g.id) t.goalId = null; });
  commit();
}
// From the task editor: make a goal (and its direction if new). Saved, but no redraw (the dialog is still open).
export function createGoal(goalName, directionName) {
  let dir = activeDirections().find((d) => d.name.toLowerCase() === directionName.toLowerCase());
  if (!dir && directionName) { dir = { id: newId(), name: directionName }; state.directions.push(dir); }
  const goal = { id: newId(), name: goalName, directionId: dir ? dir.id : null };
  state.goals.push(goal);
  persist();
  return goal;
}

// A finished focus session. Saved without a redraw (the timer redraws itself).
export function recordSession(minutes, taskId) {
  state.sessions.push({ date: todayStr(), minutes, task: taskId || null, at: new Date().toISOString() });
  persist();
}

// The journal: as many entries a day as you like. lastEntry is the last time you said how you feel.
export const lastEntry = (date) => state.journal.filter((e) => e.date === date && e.mood != null).reduce((a, b) => (a && a.at > b.at ? a : b), null);
export function addEntry(values) { const e = { id: newId(), at: new Date().toISOString(), date: todayStr(), mood: null, note: null, battery: null, topics: null, ...values }; state.journal.push(e); commit(); return e; }
export function updateEntry(id, values) { const e = state.journal.find((x) => x.id === id); if (e) { Object.assign(e, values); commit(); } }
export function deleteEntry(id) { state.journal = state.journal.filter((e) => e.id !== id); commit(); }

// Glasses of water today. Kept with the device numbers, so it reaches your other devices.
const WATER = 'drink.water';
let pouring = 0;
export const glasses = () => state.metrics.find((m) => m.metric === WATER && m.date === todayStr())?.value || 0;
export async function drink(n) {
  const row = { date: todayStr(), metric: WATER, source: 'you', value: Math.max(0, glasses() + n) };
  state.metrics = [...state.metrics.filter((m) => !(m.metric === WATER && m.date === row.date)), row]; notify();      // seen at once, also with quick taps
  pouring++;
  const saved = await db.putMetrics([row]);
  if (!--pouring && saved) { state.metrics = saved.metrics; notify(); }
}

export function saveDay(date, values) { state.days[date] = values; commit(); }
