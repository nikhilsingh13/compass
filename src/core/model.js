// What you can DO to your data. Pages call these instead of editing arrays themselves.
// Each one changes the data, then saves and redraws (commit), unless a comment says otherwise.
import { state, commit, persist } from './state.js';
import { todayStr } from './dates.js';
import { cleanRule, nextAfter } from './repeat.js';

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const byId = (id) => state.tasks.find((t) => t.id === id);
export const goalById = (id) => state.goals.find((g) => g.id === id);
export const directionById = (id) => state.directions.find((d) => d.id === id);
export const tasksOn = (date) => state.tasks.filter((t) => t.due === date);

// Remember WHEN a task was finished, so later we can see how many you finish on which days.
function setDone(t, value) {
  if (t.done === value) return;
  t.done = value;
  t.completedAt = value ? new Date().toISOString() : null;
}

export function addTask(title, due, goalId) {
  title = title.trim();
  if (!title) return;
  state.tasks.push({ id: uid(), title, notes: '', due: due || null, goalId: goalId || null, done: false, starred: false, repeat: null, created: new Date().toISOString() });
  commit();
}
// Finishing a repeating task keeps a finished copy (so your history shows it) and moves the task itself to its next date.
function finishRepeating(t) {
  const now = new Date().toISOString();
  state.tasks.push({ id: uid(), title: t.title, notes: t.notes || '', due: t.due, goalId: t.goalId, done: true, completedAt: now,
    starred: !!t.starred, repeat: null, created: now });
  if (t.repeat === 'monthly' && t.due) t.repeat = 'monthly:' + Number(t.due.slice(8));   // older rule: remember the day
  t.due = nextAfter(t.repeat, t.due, todayStr()) || t.due;
}
export function markDone(t, value) {
  if (value && t.repeat) finishRepeating(t); else setDone(t, value);
  commit();
}
export function toggleStar(t) { t.starred = !t.starred; commit(); }
export function moveTask(t, due) { t.due = due; commit(); }
export function updateTask(t, { title, due, notes, done, goalId, repeat }) {
  t.title = title.trim() || t.title;
  t.notes = notes; t.goalId = goalId || null;
  t.repeat = cleanRule(repeat);
  t.due = due || (t.repeat ? todayStr() : null);      // a repeating task always has a date
  if (done && t.repeat && !t.done) finishRepeating(t); else setDone(t, done);
  commit();
}
export function deleteTask(id) { state.tasks = state.tasks.filter((t) => t.id !== id); commit(); }

export function addDirection(name) { const d = { id: uid(), name }; state.directions.push(d); commit(); return d; }
export function addGoal(directionId, name) { const g = { id: uid(), name, directionId }; state.goals.push(g); commit(); return g; }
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
  let dir = state.directions.find((d) => d.name.toLowerCase() === directionName.toLowerCase());
  if (!dir && directionName) { dir = { id: uid(), name: directionName }; state.directions.push(dir); }
  const goal = { id: uid(), name: goalName, directionId: dir ? dir.id : null };
  state.goals.push(goal);
  persist();
  return goal;
}

// A finished focus session. Saved without a redraw (the timer redraws itself).
export function recordSession(minutes, taskId) {
  state.sessions.push({ date: todayStr(), minutes, task: taskId || null, at: new Date().toISOString() });
  persist();
}
export function saveDay(date, values) { state.days[date] = values; commit(); }
