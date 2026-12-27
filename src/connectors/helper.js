// Talks to the helper: the small Python program (backend/, started by scripts/serve.py) that can reach Garmin, Withings,
// mail, Ghostfolio and the local model. It only exists on your own computer; everywhere else this file stays quiet.
import { db } from '../db/db.js';
import { state, notify, onChange } from '../core/state.js';
import { splitText, topicsOf, cleanTopics } from '../core/brief.js';
import { updateEntry } from '../core/model.js';
import { plain } from '../core/markdown.js';
import { newReadings, keepReadings } from '../core/readings.js';

export const helper = { on: false, sources: {}, model: null, mail: null, portfolio: null, errors: {}, at: {}, ready: false };   // at: when each device was last asked (seconds); ready: we know whether there is a helper
const EVERY = 10 * 60 * 1000;           // asks this computer only; the helper itself visits Garmin once an hour
const listeners = [], asked = new Map();
export const onHelperChange = (fn) => listeners.push(fn);
const changed = () => listeners.forEach((fn) => fn());
const onThisComputer = () => ['localhost', '127.0.0.1'].includes(location.hostname);

async function api(path, body) {
  const r = await fetch('/api/' + path, { method: body ? 'POST' : 'GET', headers: { 'X-Compass': '1' }, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error('helper answered ' + r.status);
  return r.json();
}

// Each source is asked on its own, so a slow one (Garmin's first visit) does not hold up the others.
async function part(names, path, use) {
  if (!names.some((n) => helper.sources[n])) return;
  try { await use(await api(path)); } catch (e) { names.forEach((n) => { if (helper.sources[n]) helper.errors[n] = e.message; }); }
  changed();
}

export async function refreshHelper() {
  if (!onThisComputer()) { helper.ready = true; return; }
  try {
    const s = await api('status');
    if (s.helper !== 1) return;
    Object.assign(helper, { on: true, sources: s.sources, model: s.model, errors: {} });
    helper.ready = true;
  } catch { helper.ready = true; helper.on = false; helper.model = null; changed(); return; }
  changed();
  await Promise.all([
    part(['garmin', 'withings'], 'metrics', async ({ rows, errors, at }) => {
      helper.at = at || {};
      Object.assign(helper.errors, errors);
      const fresh = newReadings(rows, state.metrics), saved = fresh.length ? await db.putMetrics(fresh) : null;
      if (saved || !fresh.length) keepReadings(rows);
      if (saved && saved.changed) { state.metrics = saved.metrics; notify(); }
    }),
    part(['mail'], 'mail', ({ data, error }) => { if (error) helper.errors.mail = error; else helper.mail = data; }),
    part(['ghostfolio'], 'portfolio', ({ data, error }) => { if (error) helper.errors.ghostfolio = error; else helper.portfolio = data; }),
  ]);
}

// Free text to an ordered list [{ title, when }]. Without the model the text is split by simple rules.
export async function makePlan(text) {
  if (helper.on && helper.model) {
    try { const { tasks } = await api('plan', { text }); if (tasks && tasks.length) return tasks; } catch { /* fall through */ }
  }
  return splitText(text);
}

// The model's view of today: { energy, minutes, pick (a lighter task, or 0), line (sentences about the first task) }, or null without a model.
// The same question is asked once while the page is open.
export function advice(titles, facts) {
  if (!helper.on || !helper.model) return Promise.resolve(null);
  const key = JSON.stringify([titles, facts]);
  if (!asked.has(key)) asked.set(key, api('advice', { titles, facts }).then((r) => r.advice).catch(() => null));
  return asked.get(key);
}

// "area, city" for a position, or null without the helper.
export async function placeName(lat, lon) {
  if (!helper.on) return null;
  try { return (await api('place', { lat, lon })).name || null; } catch { return null; }
}

// Gives journal entries their topics, one at a time, wherever the model runs. An entry you sorted yourself is left alone.
let sorting = false;
const gaveUp = new Set();
async function sortJournal() {
  if (sorting || !helper.on || !helper.model || document.querySelector('#view-journal input:focus')) return;
  const e = state.journal.find((x) => x.note && x.topics == null && !gaveUp.has(x.id + x.note));
  if (!e) return;
  sorting = true;
  const text = plain(e.note).slice(0, 2000), known = [...new Set(state.journal.flatMap(topicsOf))].slice(0, 40);
  let topics = [];
  try { topics = cleanTopics((await api('topics', { text, known })).topics || []); } catch { /* the next start tries again */ }
  sorting = false;
  const now = state.journal.find((x) => x.id === e.id);          // it may have changed meanwhile
  if (topics.length && now && now.topics == null) updateEntry(e.id, { topics: topics.join(', ') }); else gaveUp.add(e.id + e.note);
  sortJournal();
}

export function initHelper() {
  onHelperChange(sortJournal); onChange(sortJournal);
  refreshHelper();
  setInterval(refreshHelper, EVERY);
}
