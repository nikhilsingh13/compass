// Compass database worker: SQLite (WASM) stored in the browser's private file system (OPFS).
// Runs off the main thread so the page never freezes. Talks to db.js by messages.
import sqlite3InitModule from '../../vendor/sqlite/index.mjs';
import { cleanBlock } from '../core/blocks.js';

const FILE = '/compass.sqlite3';
let db, pool;

// Numbered migrations. Never edit an old one; add a new one at the end.
const MIGRATIONS = [
  `CREATE TABLE directions (id TEXT PRIMARY KEY, name TEXT NOT NULL, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
   CREATE TABLE goals (id TEXT PRIMARY KEY, name TEXT NOT NULL, direction_id TEXT, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
   CREATE TABLE tasks (id TEXT PRIMARY KEY, title TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', due TEXT, goal_id TEXT,
     done INTEGER NOT NULL DEFAULT 0, completed_at TEXT, created TEXT, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
   CREATE INDEX tasks_due ON tasks(due);
   CREATE TABLE days (date TEXT PRIMARY KEY, sleep REAL, quality INTEGER, mood INTEGER, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
   CREATE TABLE sessions (at TEXT PRIMARY KEY, date TEXT NOT NULL, minutes INTEGER NOT NULL, task TEXT, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
   CREATE TABLE metrics (date TEXT NOT NULL, metric TEXT NOT NULL, source TEXT NOT NULL, value REAL NOT NULL, updated_at INTEGER NOT NULL,
     PRIMARY KEY (date, metric, source));
   CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);`,
  // 2: a star on a task ("this one matters"). Older rows and older sync files simply read as not starred.
  `ALTER TABLE tasks ADD COLUMN starred INTEGER NOT NULL DEFAULT 0;`,
  // 3: repeat rule of a task (text such as 'daily'). Empty for ordinary tasks and for older sync files.
  `ALTER TABLE tasks ADD COLUMN repeat_rule TEXT;`,
  // 4: your own order for today's tasks (lower = more important), and a remark about how you feel.
  `ALTER TABLE tasks ADD COLUMN rank REAL; ALTER TABLE days ADD COLUMN note TEXT;`,
  // 5: the journal: any number of entries a day, each with its time, how you felt (1 to 5), your words, and the Body Battery at that moment.
  // What was in days.mood and days.note is copied in (same id on every device, so nothing doubles); those two columns are no longer used.
  `CREATE TABLE journal (id TEXT PRIMARY KEY, at TEXT NOT NULL, date TEXT NOT NULL, mood INTEGER, note TEXT, battery INTEGER, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
   CREATE INDEX journal_date ON journal(date);
   INSERT INTO journal (id, at, date, mood, note, updated_at) SELECT 'day-' || date, strftime('%Y-%m-%dT%H:%M:%fZ', updated_at / 1000.0, 'unixepoch'), date, mood, note, updated_at
     FROM days WHERE deleted = 0 AND (mood IS NOT NULL OR note IS NOT NULL);`,
  // 6: topics of a journal entry, with commas. NULL = not sorted yet; '' = you said it has none.
  `ALTER TABLE journal ADD COLUMN topics TEXT;`,
  // 7: a time for a task, so it is a block in the calendar: 'HH:MM', how many minutes, and how many minutes before to remind. Empty for ordinary tasks.
  `ALTER TABLE tasks ADD COLUMN at TEXT; ALTER TABLE tasks ADD COLUMN minutes INTEGER; ALTER TABLE tasks ADD COLUMN remind INTEGER;`,
  // 8: the archive: kept, but out of sight. 1 = archived.
  `ALTER TABLE tasks ADD COLUMN archived INTEGER; ALTER TABLE goals ADD COLUMN archived INTEGER; ALTER TABLE directions ADD COLUMN archived INTEGER;`,
  // 9: workouts as your watch wrote them down: when (milliseconds), what kind, and the heart rate during it. date = the day it ended.
  `CREATE TABLE workouts (id TEXT PRIMARY KEY, date TEXT NOT NULL, start INTEGER NOT NULL, finish INTEGER NOT NULL, name TEXT NOT NULL, kind INTEGER, hr_avg INTEGER, hr_max INTEGER, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);`,
  // 10: what one device shows on all of them, each as one text that is replaced as a whole. So far: 'appointments', written by the phone.
  `CREATE TABLE outside (id TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);`,
  // 11: your own blocks of time (work, sleep, family). See src/core/own-blocks.js.
  `CREATE TABLE blocks (id TEXT PRIMARY KEY, name TEXT NOT NULL, date TEXT NOT NULL, at TEXT NOT NULL, minutes INTEGER NOT NULL, days TEXT NOT NULL DEFAULT '', skip TEXT NOT NULL DEFAULT '', updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);`,
  // 12: an anchor of your day (a workout, a meditation): it comes first in the time budget. 1 = yes.
  `ALTER TABLE tasks ADD COLUMN anchor INTEGER;`,
];

// How each table maps between app objects and rows. key = primary key column.
const TABLES = {
  directions: { key: 'id', cols: ['id', 'name', 'archived'], fromRow: (r) => ({ id: r.id, name: r.name, archived: r.archived === 1 }), toRow: (o) => [o.id, o.name, o.archived ? 1 : 0] },
  goals: { key: 'id', cols: ['id', 'name', 'direction_id', 'archived'], fromRow: (r) => ({ id: r.id, name: r.name, directionId: r.direction_id, archived: r.archived === 1 }), toRow: (o) => [o.id, o.name, o.directionId ?? null, o.archived ? 1 : 0] },
  tasks: {
    key: 'id', cols: ['id', 'title', 'notes', 'due', 'goal_id', 'done', 'completed_at', 'created', 'starred', 'repeat_rule', 'rank', 'at', 'minutes', 'remind', 'archived', 'anchor'],
    fromRow: (r) => ({ id: r.id, title: r.title, notes: r.notes, due: r.due, goalId: r.goal_id, done: !!r.done, completedAt: r.completed_at, created: r.created, starred: !!r.starred, repeat: r.repeat_rule, rank: r.rank, anchor: r.anchor === 1, archived: r.archived === 1, ...cleanBlock(r) }),
    toRow: (o) => [o.id, o.title, o.notes || '', o.due ?? null, o.goalId ?? null, o.done ? 1 : 0, o.completedAt ?? null, o.created ?? null, o.starred ? 1 : 0, o.repeat ?? null, o.rank ?? null, o.at ?? null, o.minutes ?? null, o.remind ?? null, o.archived ? 1 : 0, o.anchor ? 1 : 0],
  },
  days: { key: 'date', cols: ['date', 'sleep', 'quality', 'mood', 'note'], fromRow: (r) => ({ date: r.date, sleep: r.sleep, quality: r.quality, mood: r.mood, note: r.note }), toRow: (o) => [o.date, o.sleep ?? null, o.quality ?? null, o.mood ?? null, o.note ?? null] },
  journal: { key: 'id', cols: ['id', 'at', 'date', 'mood', 'note', 'battery', 'topics'], fromRow: (r) => ({ id: r.id, at: r.at, date: r.date, mood: r.mood, note: r.note, battery: r.battery, topics: r.topics }), toRow: (o) => [o.id, o.at, o.date, o.mood ?? null, o.note ?? null, o.battery ?? null, o.topics ?? null] },
  workouts: { key: 'id', cols: ['id', 'date', 'start', 'finish', 'name', 'kind', 'hr_avg', 'hr_max'], fromRow: (r) => ({ id: r.id, date: r.date, start: r.start, finish: r.finish, name: r.name, kind: r.kind, avg: r.hr_avg, max: r.hr_max }), toRow: (o) => [o.id, o.date, o.start, o.finish, o.name, o.kind ?? null, o.avg ?? null, o.max ?? null] },
  blocks: { key: 'id', cols: ['id', 'name', 'date', 'at', 'minutes', 'days', 'skip'], fromRow: (r) => ({ id: r.id, name: r.name, date: r.date, at: r.at, minutes: r.minutes, days: r.days, skip: r.skip }), toRow: (o) => [o.id, o.name, o.date, o.at, o.minutes, o.days || '', o.skip || ''] },
  outside: { key: 'id', cols: ['id', 'value'], fromRow: (r) => ({ id: r.id, value: r.value }), toRow: (o) => [o.id, o.value] },
  sessions: { key: 'at', cols: ['at', 'date', 'minutes', 'task'], fromRow: (r) => ({ at: r.at, date: r.date, minutes: r.minutes, task: r.task }), toRow: (o) => [o.at, o.date, o.minutes, o.task ?? null] },
};

async function open() {
  const sqlite3 = await sqlite3InitModule();
  // The "sahpool" storage works on any static host (no special headers). One tab at a time.
  // preserveOnInitFailure: without it, SQLite DELETES the database when it cannot be opened (another tab, or a page that is just closing).
  pool = await sqlite3.installOpfsSAHPoolVfs({ name: 'compass-pool', directory: '/compass', preserveOnInitFailure: true });
  db = new pool.OpfsSAHPoolDb(FILE);
  db.exec('PRAGMA foreign_keys = ON');
  let v = db.selectValue('PRAGMA user_version');
  while (v < MIGRATIONS.length) {
    db.exec('BEGIN');
    try { db.exec(MIGRATIONS[v]); db.exec(`PRAGMA user_version = ${v + 1}`); db.exec('COMMIT'); }
    catch (e) { db.exec('ROLLBACK'); throw e; }
    v++;
  }
  return { version: v, sqlite: sqlite3.version.libVersion };
}

// Rows as plain objects. A number too big for JavaScript comes back as a BigInt, which cannot be saved or sent: one such row must not lock you out.
const rows = (sql) => db.selectObjects(sql).map((r) => { for (const k in r) if (typeof r[k] === 'bigint') r[k] = Number(r[k]); return r; });
function loadAll() {
  const out = {};
  for (const [name, t] of Object.entries(TABLES)) {
    out[name] = rows(`SELECT * FROM ${name} WHERE deleted = 0 ORDER BY rowid`).map(t.fromRow);
  }
  out.metrics = rows('SELECT date, metric, source, value FROM metrics');
  out.meta = Object.fromEntries(db.selectArrays('SELECT key, value FROM meta'));
  return out;
}

// What you do here is always newer than what was there, also when a row came from a device whose clock runs ahead.
// changes: { tableName: { put: [objects], del: [keys] } }. Deleting keeps a tombstone (needed later for sync).
function commit(changes, meta) {
  const now = Date.now();
  db.exec('BEGIN');
  try {
    for (const [name, c] of Object.entries(changes || {})) {
      const t = TABLES[name];
      if (!t) throw new Error('unknown table ' + name);
      const cols = [...t.cols, 'updated_at', 'deleted'];
      const upd = t.cols.filter((x) => x !== t.key).map((x) => `${x}=excluded.${x}`).concat(`updated_at=max(excluded.updated_at, ${name}.updated_at+1)`, 'deleted=0').join(',');
      const put = db.prepare(`INSERT INTO ${name} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')}) ON CONFLICT(${t.key}) DO UPDATE SET ${upd}`);
      try { for (const o of c.put || []) put.bind([...t.toRow(o), now, 0]).stepReset(); } finally { put.finalize(); }
      const del = db.prepare(`UPDATE ${name} SET deleted=1, updated_at=max(?, updated_at+1) WHERE ${t.key}=?`);
      try { for (const k of c.del || []) del.bind([now, k]).stepReset(); } finally { del.finalize(); }
    }
    for (const [k, v] of Object.entries(meta || {})) db.exec({ sql: 'INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', bind: [k, String(v)] });
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

// Numbers from devices (Garmin, Withings). Only rows whose value really changed are written, so an unchanged refresh causes no sync.
function putMetrics(rows) {
  db.exec('BEGIN');
  try {
    const put = db.prepare(`INSERT INTO metrics (date, metric, source, value, updated_at) VALUES (?,?,?,?,?)
      ON CONFLICT(date, metric, source) DO UPDATE SET value=excluded.value, updated_at=max(excluded.updated_at, metrics.updated_at+1) WHERE value <> excluded.value`);
    let changed = 0;
    try { for (const r of rows) { put.bind([r.date, r.metric, r.source, r.value, Date.now()]).stepReset(); changed += db.changes(); } } finally { put.finalize(); }
    db.exec('COMMIT');
    return { changed, metrics: loadAll().metrics };
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

// ---- sync support: every row, including tombstones, so another device can merge ----
// Columns that came later. A device with an older version does not send them, and drops them from what it receives.
const LATE = { tasks: ['at', 'minutes', 'remind', 'archived', 'anchor'], goals: ['archived'], directions: ['archived'] };
// A row from more than a year ahead is damaged: taking it would block your own edits of it. The margin is wide and never below 2026, so a device whose clock is behind drops nothing good.
const latest = () => Math.max(Date.now(), 1798675200000) + 366 * 864e5;
const SYNC_TABLES = ['directions', 'goals', 'tasks', 'days', 'journal', 'sessions', 'metrics', 'workouts', 'outside', 'blocks'];
function dump() { return Object.fromEntries(SYNC_TABLES.map((t) => [t, rows(`SELECT * FROM ${t}`)])); }
// Newer row wins (by updated_at). Column and table names come from our own schema, never from the incoming data.
function merge(remote) {
  if (!remote || typeof remote !== 'object') throw new Error('bad sync data');
  let changed = 0; const limit = latest();
  db.exec('BEGIN');
  try {
    for (const t of SYNC_TABLES) {
      const theirs = remote[t];
      if (!Array.isArray(theirs)) continue;
      const info = db.selectObjects(`PRAGMA table_info(${t})`);
      const cols = info.map((c) => c.name), pks = info.filter((c) => c.pk > 0).sort((a, b) => a.pk - b.pk).map((c) => c.name);
      const late = LATE[t] || [], sel = db.prepare(`SELECT ${['updated_at', ...late].join(', ')} FROM ${t} WHERE ${pks.map((k) => k + '=?').join(' AND ')}`);
      const setList = cols.filter((c) => !pks.includes(c)).map((c) => `${c}=excluded.${c}`).join(',');
      const ins = db.prepare(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')}) ON CONFLICT(${pks.join(',')}) DO UPDATE SET ${setList}`);
      const add = late.length && db.prepare(`UPDATE ${t} SET ${late.map((c) => c + '=?').join(', ')} WHERE id=?`);
      const dflt = (c) => { const d = c.dflt_value; return d === null ? null : /^'.*'$/.test(d) ? d.slice(1, -1) : Number(d); };
      try {
        for (const r of theirs) {
          if (!r || typeof r !== 'object' || !Number.isSafeInteger(r.updated_at) || r.updated_at > limit) continue;
          const key = pks.map((k) => r[k]);
          if (key.some((k) => k === undefined || k === null)) continue;
          sel.bind(key);
          const known = sel.step(), local = known ? sel.get(0) : null, mine = known ? Object.fromEntries(late.map((c, i) => [c, sel.get(i + 1)])) : null;
          sel.reset();
          const from = { ...mine, ...r };                   // what an older version does not know, it must not wipe
          const vals = info.map((c) => (typeof from[c.name] === 'string' || (typeof from[c.name] === 'number' && Math.abs(from[c.name]) <= Number.MAX_SAFE_INTEGER) ? from[c.name] : (c.notnull ? dflt(c) : null)));
          if (local === null || r.updated_at > local) {
            if (info.some((c, i) => c.notnull && vals[i] === null)) { console.warn(`Sync: skipped a broken row in ${t}`); continue; }      // one bad row does not stop the rest
            ins.bind(vals).stepReset(); changed++;
          } else if (mine && r.updated_at === local) {      // same age, but this device may have got the row before it knew these columns: take only what it misses
            const more = { ...(mine.at === null && cleanBlock(r).at ? cleanBlock(r) : {}), ...(mine.archived === null && r.archived === 1 ? { archived: 1 } : {}), ...(mine.anchor === null && r.anchor === 1 ? { anchor: 1 } : {}) };
            if (Object.keys(more).length) { add.bind([...late.map((c) => ({ ...mine, ...more })[c]), key[0]]).stepReset(); changed++; }
          }
        }
      } finally { sel.finalize(); ins.finalize(); if (add) add.finalize(); }
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return { changed, data: loadAll() };
}

const ops = {
  dump() { return dump(); },
  putMetrics(rows) { return putMetrics(rows); },
  merge(remote) { return merge(remote); },
  async init() { const info = await open(); return { info, data: loadAll() }; },
  commit({ changes, meta }) { commit(changes, meta); return true; },
  async export() { return await pool.exportFile(FILE); },
};

self.onmessage = async (e) => {
  const { id, op, payload } = e.data;
  try {
    const result = await ops[op](payload);
    self.postMessage({ id, ok: true, result }, result instanceof Uint8Array ? [result.buffer] : []);
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err && err.message || err), name: err && err.name });
  }
};
