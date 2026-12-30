// The app's data in memory, and the one way it is saved and announced.
//   state     : everything the pages read (always read it as state.tasks, never keep your own copy)
//   persist() : write what changed to the database
//   notify()  : tell the app to redraw
//   commit()  : persist() + notify(). Use this after any change you want saved and shown.
import { db } from '../db/db.js';

export const state = { tasks: [], directions: [], goals: [], sessions: [], journal: [], days: {}, metrics: [], workouts: [], outside: [], blocks: [] };   // days: 'YYYY-MM-DD' -> { sleep, quality }; journal: { id, at, date, mood, note, battery, topics }; metrics: { date, metric, source, value } from devices

// Replace everything (at start, and after a sync brought in other devices' changes).
export function setData(d) {
  state.tasks = d.tasks; state.directions = d.directions; state.goals = d.goals; state.sessions = d.sessions;
  state.metrics = d.metrics || []; state.journal = d.journal || []; state.workouts = d.workouts || []; state.outside = d.outside || []; state.blocks = d.blocks || [];
  state.days = Object.fromEntries(d.days.map(({ date, ...v }) => [date, v]));
}

const everything = () => ({ ...state, days: Object.entries(state.days).map(([date, v]) => ({ date, ...v })) });
db.follow(everything);
export function persist() { db.commit(everything); }

const listeners = [];
export const onChange = (fn) => listeners.push(fn);
export const notify = () => listeners.forEach((fn) => fn());
export function commit() { persist(); notify(); }
