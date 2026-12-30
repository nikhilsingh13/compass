// Compass data layer. The rest of the app only talks to `db` (below), never to SQL.
// Mode "sqlite": SQLite in a worker. Mode "local": old localStorage fallback if the browser can't do it.
// Announces `compass-saved` on window after every successful save (sync listens), `compass-save-error` on failure,
// and `compass-synced` ({detail: all data}) when a sync brought in another device's changes.
import { readJSON } from '../core/storage.js';

const TABLES = ['tasks', 'directions', 'goals', 'days', 'journal', 'sessions', 'workouts', 'outside', 'blocks'];
const KEYS = { tasks: 'id', directions: 'id', goals: 'id', days: 'date', journal: 'id', sessions: 'at', workouts: 'id', outside: 'id', blocks: 'id' };
const LEGACY = { tasks: 'compass.v1', tree: 'compass.tree.v1', days: 'compass.days', journal: 'compass.journal', sessions: 'compass.sessions' };
let worker, nextId = 1, mode = 'local', problem = '';
const pending = new Map();
let known = {};          // table -> Map(key -> JSON signature) of what is already stored
let queue = Promise.resolve();

const call = (op, payload) => new Promise((resolve, reject) => {
  const id = nextId++; pending.set(id, { resolve, reject }); worker.postMessage({ id, op, payload });
});

// Before there was a journal, a day held one mood and one remark. The id is the same everywhere, so nothing doubles.
export const fromDays = (days) => Object.entries(days).filter(([, v]) => v && (v.mood || v.note)).map(([date, v]) => ({ id: 'day-' + date, at: date + 'T12:00:00.000Z', date, mood: v.mood ?? null, note: v.note ?? null, battery: null }));

function legacyData() {
  const tree = readJSON(LEGACY.tree, {});
  const days = readJSON(LEGACY.days, {});
  return {
    tasks: readJSON(LEGACY.tasks, []), directions: tree.directions || [], goals: tree.goals || [],
    days: Object.entries(days).map(([date, v]) => ({ date, ...v })), journal: readJSON(LEGACY.journal, null) || fromDays(days), sessions: readJSON(LEGACY.sessions, []),
  };
}
const remember = (data) => { known = {}; for (const t of TABLES) known[t] = new Map((data[t] || []).map((o) => [o[KEYS[t]], JSON.stringify(o)])); };

function diff(state) {
  const changes = {}; let any = false;
  for (const t of TABLES) {
    const cur = state[t] || [], prev = known[t], seen = new Set(), put = [], del = [];
    for (const o of cur) { const k = o[KEYS[t]], sig = JSON.stringify(o); seen.add(k); if (prev.get(k) !== sig) put.push(o); }
    for (const k of prev.keys()) if (!seen.has(k)) del.push(k);
    if (put.length || del.length) { changes[t] = { put, del }; any = true; }
  }
  return any ? changes : null;
}

async function open() {
  try {
    if (!window.Worker) throw new Error('no Web Worker');
    worker = new Worker(new URL('./db-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => { const p = pending.get(e.data.id); if (!p) return; pending.delete(e.data.id); e.data.ok ? p.resolve(e.data.result) : p.reject(new Error(e.data.error)); };
    worker.onerror = (e) => { for (const p of pending.values()) p.reject(new Error(e.message || 'worker failed')); pending.clear(); };
    const { info, data } = await call('init');
    mode = 'sqlite';
    if (!data.meta.migrated) {            // first run: bring over what the old version kept in localStorage
      const old = legacyData();
      known = Object.fromEntries(TABLES.map((t) => [t, new Map()]));
      const ch = diff(old);
      await call('commit', { changes: ch || {}, meta: { migrated: new Date().toISOString() } });
      remember(old);
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      return { ...old, mode, info, migrated: !!ch };
    }
    remember(data);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    return { ...data, mode, info };
  } catch (err) {
    mode = 'local'; problem = err.message;
    const old = legacyData(); remember(old);
    return { ...old, mode, problem };
  }
}

// Save whatever changed since last time. Safe to call often; saves run one after another.
// Give a function that returns the data, so that a save which had to wait for a sync writes what is there now, not what was there before.
function commit(data) {
  queue = queue.then(async () => {
    const state = typeof data === 'function' ? data() : data, changes = diff(state);
    if (!changes) return;
    const sent = Object.entries(changes).map(([t, c]) => [t, c.put.map((o) => [o[KEYS[t]], JSON.stringify(o)]), c.del]);     // as it is now: it may change again while saving
    if (mode === 'sqlite') await call('commit', { changes });
    else {
      localStorage.setItem(LEGACY.tasks, JSON.stringify(state.tasks));
      localStorage.setItem(LEGACY.tree, JSON.stringify({ directions: state.directions, goals: state.goals }));
      localStorage.setItem(LEGACY.days, JSON.stringify(Object.fromEntries((state.days || []).map(({ date, ...v }) => [date, v]))));
      localStorage.setItem(LEGACY.journal, JSON.stringify(state.journal || []));
      localStorage.setItem(LEGACY.sessions, JSON.stringify(state.sessions));
    }
    for (const [t, put, del] of sent) { for (const [k, sig] of put) known[t].set(k, sig); for (const k of del) known[t].delete(k); }
    window.dispatchEvent(new Event('compass-saved'));
  }).catch((err) => { console.error('Compass save failed', err); window.dispatchEvent(new CustomEvent('compass-save-error', { detail: err.message })); });
  return queue;
}

// Device numbers. Returns { changed, metrics }; null when there is no database to keep them in.
const putMetrics = (rows) => (queue = queue.then(async () => {
  if (mode !== 'sqlite') return null;
  const r = await call('putMetrics', rows);
  if (r.changed) window.dispatchEvent(new Event('compass-saved'));
  return r;
}).catch((err) => { console.error('Compass could not save device numbers', err); return null; }));

// Sync helpers: dump everything, or merge rows from another device (returns the fresh data).
const dump = () => queue.then(() => { if (mode !== 'sqlite') throw new Error('sync needs the database'); return call('dump'); });
// What you changed here and is not saved yet is put back on top, in the same step: nothing typed during a sync is lost.
// Then `compass-synced` hands the result to the app at once; the app must take it over before the next save.
let current = null;                     // returns the data the app has now
const follow = (fn) => { current = fn; };
const merge = (remote) => {
  const step = queue.then(async () => {
    const r = await call('merge', remote);
    if (!r.changed) return r;
    const mine = (current && diff(current())) || {}, data = { ...r.data };
    remember(r.data);
    for (const [t, { put, del }] of Object.entries(mine)) {
      const key = KEYS[t], rows = new Map(data[t].map((o) => [o[key], o]));
      put.forEach((o) => rows.set(o[key], o)); del.forEach((k) => rows.delete(k));
      data[t] = [...rows.values()];
    }
    window.dispatchEvent(new CustomEvent('compass-synced', { detail: data }));
    return { ...r, data };
  });
  queue = step.catch(() => {});         // a sync that fails must not stop later saves
  return step;
};
export const db = { open, follow, commit, putMetrics, dump, merge, exportFile: () => call('export') };
