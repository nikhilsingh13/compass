// Compass data layer. The rest of the app only talks to `db` (below), never to SQL.
// Mode "sqlite": SQLite in a worker. Mode "local": old localStorage fallback if the browser can't do it.
// Announces `compass-saved` on window after every successful save (sync listens), `compass-save-error` on failure.
import { readJSON } from '../core/storage.js';

const TABLES = ['tasks', 'directions', 'goals', 'days', 'sessions'];
const KEYS = { tasks: 'id', directions: 'id', goals: 'id', days: 'date', sessions: 'at' };
const LEGACY = { tasks: 'compass.v1', tree: 'compass.tree.v1', days: 'compass.days', sessions: 'compass.sessions' };
let worker, nextId = 1, mode = 'local', problem = '';
const pending = new Map();
let known = {};          // table -> Map(key -> JSON signature) of what is already stored
let queue = Promise.resolve();

const call = (op, payload) => new Promise((resolve, reject) => {
  const id = nextId++; pending.set(id, { resolve, reject }); worker.postMessage({ id, op, payload });
});

function legacyData() {
  const tree = readJSON(LEGACY.tree, {});
  const days = readJSON(LEGACY.days, {});
  return {
    tasks: readJSON(LEGACY.tasks, []), directions: tree.directions || [], goals: tree.goals || [],
    days: Object.entries(days).map(([date, v]) => ({ date, ...v })), sessions: readJSON(LEGACY.sessions, []),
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
function commit(state) {
  queue = queue.then(async () => {
    const changes = diff(state);
    if (!changes) return;
    if (mode === 'sqlite') await call('commit', { changes });
    else {
      localStorage.setItem(LEGACY.tasks, JSON.stringify(state.tasks));
      localStorage.setItem(LEGACY.tree, JSON.stringify({ directions: state.directions, goals: state.goals }));
      localStorage.setItem(LEGACY.days, JSON.stringify(Object.fromEntries((state.days || []).map(({ date, ...v }) => [date, v]))));
      localStorage.setItem(LEGACY.sessions, JSON.stringify(state.sessions));
    }
    for (const [t, c] of Object.entries(changes)) { for (const o of c.put) known[t].set(o[KEYS[t]], JSON.stringify(o)); for (const k of c.del) known[t].delete(k); }
    window.dispatchEvent(new Event('compass-saved'));
  }).catch((err) => { console.error('Compass save failed', err); window.dispatchEvent(new CustomEvent('compass-save-error', { detail: err.message })); });
  return queue;
}

// Sync helpers: dump everything, or merge rows from another device (returns the fresh data).
const dump = () => queue.then(() => { if (mode !== 'sqlite') throw new Error('sync needs the database'); return call('dump'); });
const merge = (remote) => (queue = queue.then(async () => { const r = await call('merge', remote); remember(r.data); return r; }));
export const db = { open, commit, dump, merge, exportFile: () => call('export') };
