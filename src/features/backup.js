// Export (download a JSON backup) and Import (add what is missing from a backup).
import { cleanBlock } from '../core/blocks.js';
import { input } from '../ui/dom.js';
import { state, commit } from '../core/state.js';
import { fromDays } from '../db/db.js';
import { todayStr } from '../core/dates.js';
import { cleanTopics } from '../core/brief.js';
import { LONGEST } from './quick-add.js';
import { withWorkouts } from '../core/workouts.js';
import { cleanOwn } from '../core/own-blocks.js';
import { cleanRule } from '../core/repeat.js';
import { settings, saveSettings } from '../core/settings.js';
import { LEN, CFG, saveFocusConfig } from './focus/config.js';
import { applyFocusConfig } from './focus/timer.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const inRange = (v, lo, hi) => (Number.isFinite(Number(v)) && v !== null && v !== '' && Number(v) >= lo && Number(v) <= hi ? Number(v) : null);

export function exportBackup() {
  const { tasks, directions, goals, days, journal, sessions, workouts, blocks } = state;
  const blob = new Blob([JSON.stringify({ app: 'compass', version: 5, tasks, directions, goals, days, journal, sessions, workouts, blocks, settings, focus: { len: LEN, cfg: CFG } }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `compass-backup-${todayStr()}.json`;
  a.click(); URL.revokeObjectURL(a.href);
}

// Focus sessions that are not here yet (their key is the moment they were saved). Bad rows are skipped.
function newSessions(list) {
  const have = new Set(state.sessions.map((s) => s.at)), out = [];
  (Array.isArray(list) ? list : []).forEach((s) => {
    const minutes = s && inRange(s.minutes, 1, 1440);
    if (!minutes || !DATE.test(s.date) || typeof s.at !== 'string' || Number.isNaN(Date.parse(s.at)) || have.has(s.at)) return;
    have.add(s.at);
    out.push({ date: s.date, minutes: Math.round(minutes), task: s.task ? String(s.task) : null, at: s.at });
  });
  return out;
}

// Journal entries that are not here yet. Older backups kept one mood and remark in each day.
function newEntries(data) {
  const have = new Set(state.journal.map((e) => e.id)), out = [];
  (Array.isArray(data.journal) ? data.journal : fromDays(data.days || {})).forEach((e) => {
    if (!e || typeof e.id !== 'string' || !e.id || have.has(e.id) || !DATE.test(e.date) || typeof e.at !== 'string' || Number.isNaN(Date.parse(e.at))) return;
    const mood = inRange(e.mood, 1, 5), note = e.note ? String(e.note).slice(0, LONGEST) : null;
    if (mood == null && !note) return;
    have.add(e.id); out.push({ id: e.id, at: e.at, date: e.date, mood, note, battery: inRange(e.battery, 0, 100), topics: typeof e.topics === 'string' ? cleanTopics(e.topics.split(',')).join(', ') : null });
  });
  return out;
}

// Copy only settings we know, and only values of the right kind.
function restoreSettings(data) {
  const from = data.settings || {}, w = from.weather || {}, f = data.focus || {}, len = f.len || {}, cfg = f.cfg || {};
  for (const group of ['now', 'manual']) {
    for (const k of Object.keys(settings[group])) if (typeof from[group]?.[k] === 'boolean') settings[group][k] = from[group][k];
  }
  if (typeof w.enabled === 'boolean') settings.weather.enabled = w.enabled;
  if (w.units === 'C' || w.units === 'F') settings.weather.units = w.units;
  const lat = inRange(w.lat, -90, 90), lon = inRange(w.lon, -180, 180);
  if (lat != null && lon != null) Object.assign(settings.weather, { lat, lon, place: typeof w.place === 'string' ? w.place : '', auto: w.auto === true });
  const num = (to, src, k, lo, hi) => { const v = inRange(src[k], lo, hi); if (v != null) to[k] = Math.round(v); };
  num(LEN, len, 'focus', 1, 180); num(LEN, len, 'short', 1, 60); num(LEN, len, 'long', 1, 120);
  num(CFG, cfg, 'every', 2, 12); num(CFG, cfg, 'daily', 1, 24);
  if (typeof cfg.autostart === 'boolean') CFG.autostart = cfg.autostart;
  saveSettings(); saveFocusConfig(); applyFocusConfig();
}

const text = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
// Only adds things that are not here yet (matched by id), and cleans every value on the way in.
async function importBackup(file) {
  const data = JSON.parse(await file.text());
  if (!Array.isArray(data.tasks)) throw new Error('not a Compass backup');
  // Ids as text before they are compared, each one once: nothing in a file can take the place of what you have.
  const news = (list, mine, ok) => { const have = new Set(mine.map((x) => x.id)); return (Array.isArray(list) ? list : []).filter((x) => x && ['string', 'number'].includes(typeof x.id) && x.id !== '' && ok(x)).map((x) => ({ ...x, id: String(x.id) })).filter((x) => !have.has(x.id) && have.add(x.id)); };
  const named = (x) => typeof x.name === 'string' && x.name !== '', fresh = news(data.tasks, state.tasks, (t) => typeof t.title === 'string'), directions = news(data.directions, state.directions, named), goals = news(data.goals, state.goals, named);
  if (!confirm(`Add ${fresh.length} new task(s) and ${newEntries(data).length} journal entries from this backup? What you have stays.`)) return;
  const withSettings = (data.settings || data.focus) && confirm('Also replace the settings on this device with the ones in the backup (Today page, weather place, focus lengths)?');
  Object.entries(data.days || {}).forEach(([date, v]) => {
    if (DATE.test(date) && !state.days[date] && v && typeof v === 'object') {
      state.days[date] = { sleep: inRange(v.sleep, 0, 24), quality: inRange(v.quality, 1, 5) };
    }
  });
  directions.forEach((d) => state.directions.push({ id: d.id, name: d.name, archived: d.archived === true }));
  goals.forEach((g) => state.goals.push({ id: g.id, name: g.name, directionId: text(g.directionId) || null, archived: g.archived === true }));
  state.tasks.push(...fresh.map((t) => ({
    id: t.id, goalId: text(t.goalId) || null, title: t.title, notes: text(t.notes),
    due: DATE.test(t.due) ? t.due : null, done: !!t.done, completedAt: (t.done && text(t.completedAt)) || null,
    starred: !!t.starred, anchor: t.anchor === true, archived: t.archived === true, ...cleanBlock(DATE.test(t.due) ? t : {}), repeat: cleanRule(t.repeat), rank: Number.isFinite(t.rank) ? t.rank : null, created: typeof t.created === 'string' && t.created ? t.created : new Date().toISOString(),
  })));
  state.sessions.push(...newSessions(data.sessions));
  state.journal.push(...newEntries(data));
  state.workouts = withWorkouts(state.workouts, data.workouts) || state.workouts;
  const haveB = new Set(state.blocks.map((b) => b.id));
  (Array.isArray(data.blocks) ? data.blocks : []).map(cleanOwn).forEach((b) => { if (b && !haveB.has(b.id)) { haveB.add(b.id); state.blocks.push(b); } });
  if (withSettings) restoreSettings(data);
  commit();
}

// Opens the file picker, then imports.
export function pickBackup() {
  const pick = input('file', { accept: 'application/json', id: 'file-import', hidden: true });
  pick.onchange = async () => {
    const f = pick.files[0]; pick.remove();
    if (!f) return;
    try { await importBackup(f); } catch (err) { alert('Could not read that file: ' + err.message); }
  };
  document.getElementById('file-import')?.remove();
  document.body.append(pick); pick.click();
}
