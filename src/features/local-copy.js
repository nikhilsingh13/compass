// A real database file on your own computer: after each successful sync the helper gets a copy (backend/copies.py). Only at http://localhost:8000.
// Never without a sync just before, so old data in a browser that is signed out cannot replace a newer copy.
import { db } from '../db/db.js';
import { helper, onHelperChange } from '../connectors/helper.js';
import { isOn, lastSync } from '../sync/sync.js';
import { refresh, currentPage } from '../core/router.js';

const WAIT = 20 * 1000, LEAST = 60 * 1000;         // let a few changes come together; at most one copy a minute
const copy = { at: null, error: '' };
let due = true, busy = false, timer, last = 0, asked = false;
const show = () => { if (currentPage() === 'settings') refresh(); };

async function call(body) {
  const r = await fetch('/api/copy', { method: body ? 'POST' : 'GET', headers: { 'X-Compass': '1', ...(body ? { 'Content-Type': 'application/octet-stream' } : {}) }, body }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'the helper answered ' + r.status);
  return j;
}
async function make() {
  if (busy || !due || !helper.on || !isOn()) return;
  busy = true; due = false;
  try { Object.assign(copy, await call(new Blob([await db.exportFile()])), { error: '' }); }
  catch (e) { due = true; copy.error = e.message; }
  busy = false; last = Date.now(); show();
}
function soon() { clearTimeout(timer); timer = setTimeout(make, Math.max(WAIT, last + LEAST - Date.now())); }
const justSynced = () => Date.now() - Date.parse(lastSync() || 0) < 60 * 1000;

export function copyLine() {
  if (!helper.on) return 'On your own computer Compass can also keep a real database file by itself: start it there with python3 scripts/serve.py, open http://localhost:8000 and sign in to Google.';
  const at = copy.at && new Date(copy.at * 1000), have = at && `Copy on this computer: ${at.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}, ${at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}, with ${copy.tasks.toLocaleString('en')} tasks and ${copy.journal.toLocaleString('en')} journal entries. It is in ${copy.folder} and renews itself after each sync.`;
  return [copy.error && `The last copy did not work: ${copy.error}.`, have || 'No copy on this computer yet.', !isOn() && 'Sign in to Google here to keep it up to date.'].filter(Boolean).join(' ');
}
export function initLocalCopy() {
  onHelperChange(async () => {
    if (!helper.on || asked) return;
    asked = true;
    try { Object.assign(copy, await call()); } catch (e) { copy.error = e.message; }
    if (justSynced()) soon(); show();
  });
  ['compass-saved', 'compass-synced'].forEach((name) => window.addEventListener(name, () => { due = true; }));
  window.addEventListener('compass-sync-state', (e) => { if (e.detail.state === 'ok' && helper.on && due && justSynced()) soon(); });
}
