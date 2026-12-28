// The sync itself: "Sign in with Google", then it just syncs. This file decides WHEN and WHAT; the other files in
// this folder do the how (google-auth: sign-in, drive: files, crypto: format and encryption, keystore: remembered key).
//
// States: off, needs-signin, syncing, ok, needs-passphrase, error.
// Events on window: `compass-sync-state` (state changed), `compass-synced` ({detail: fresh data} when another
// device's changes arrived). It listens for `compass-saved` (from the database) to sync after you edit.
import { db } from '../db/db.js';
import { requestToken, revokeToken, hasLiveToken } from './google-auth.js';
import { findFile, download, upload } from './drive.js';
import { ITER, hex, unhex, deriveKey, seal, sealPlain, readFile } from './crypto.js';
import { memKeys, idbPut, idbClear, findKey } from './keystore.js';

const LS = { on: 'compass.sync.on', e2e: 'compass.sync.e2e', keyinfo: 'compass.sync.keyinfo', last: 'compass.lastsync' };
const ls = (k) => localStorage.getItem(k);
let state = 'off', detail = '', running = false, again = false, timer = null, wantPlain = false, turningOn = false;

export const getState = () => state;
export const getMessage = () => detail;
export const lastSync = () => ls(LS.last);
export const isE2E = () => ls(LS.e2e) === '1';
export const isKeyless = () => isE2E() && !ls(LS.keyinfo);          // encryption was on here, but this device has no key now (you signed out)
export const isOn = () => ls(LS.on) === '1';

function setState(s, d) {
  state = s; detail = d || '';
  window.dispatchEvent(new CustomEvent('compass-sync-state', { detail: { state, message: detail } }));
}
const saveKeyInfo = (ki) => localStorage.setItem(LS.keyinfo, JSON.stringify(ki));

const NOT_ENCRYPTED = 'Encryption is on here, but the Drive copy is not encrypted. Nothing was synced. If you turned encryption off on another device, turn it off here too. If you did not, somebody may have replaced the file: leave encryption on.';

let plainOk = false, replacing = false, failure = null;      // you said the plain copy is yours; encryption was on already, so a plain copy is replaced, not read; what went wrong last
// One round: read Drive, merge into the local database, write the combined result back.
export async function syncNow() {
  if (!isOn()) return;
  if (!hasLiveToken()) { setState('needs-signin'); return; }
  if (running) { again = true; return; }
  running = true; failure = null; setState('syncing');
  try {
    const file = await findFile(), strict = isE2E() && !wantPlain && !turningOn;
    if (!file && strict && isKeyless()) throw new Error(NOT_ENCRYPTED);
    if (file) {
      const r = await readFile(await download(file.id), null);
      const suspect = r.plain && isE2E() && !plainOk;
      if (suspect && wantPlain) throw Object.assign(new Error(NOT_ENCRYPTED), { plain: true });
      if (r.plain && strict) throw new Error(NOT_ENCRYPTED);              // somebody may have put it there: neither read it nor follow it
      if (r.needPass) { localStorage.setItem(LS.e2e, '1'); setState('needs-passphrase'); return; }
      if (r.keyinfo) { localStorage.setItem(LS.e2e, '1'); saveKeyInfo(r.keyinfo); }
      if (!(suspect && replacing)) await db.merge(r.obj.tables);                    // announces `compass-synced` itself, so nothing you type meanwhile is lost
    }
    const payload = { v: 1, at: new Date().toISOString(), tables: await db.dump() };
    let blob;
    if (isE2E() && !wantPlain) {
      const ki = JSON.parse(ls(LS.keyinfo) || 'null'), id = ki && ki.salt + ':' + ki.iter, key = id && await findKey(id);
      if (!key) { setState('needs-passphrase'); return; }
      memKeys.set(id, key);
      blob = await seal(payload, key, unhex(ki.salt), ki.iter);
    } else blob = await sealPlain(payload);
    await upload(file && file.id, blob);
    localStorage.setItem(LS.last, new Date().toISOString());
    setState('ok');
  } catch (e) {
    failure = e;
    if (e.signin) setState('needs-signin'); else setState('error', e.message);
  } finally { running = false; if (again) { again = false; schedule(1500); } }
}
function schedule(ms) { clearTimeout(timer); timer = setTimeout(syncNow, ms); }

// ---------- what the user can do ----------
export async function signIn() {
  try { await requestToken(''); }
  catch (e) {
    const msg = 'Sign-in was cancelled or blocked (' + e.message + ').';
    setState(isOn() ? 'needs-signin' : 'off', msg);
    throw new Error(msg);
  }
  localStorage.setItem(LS.on, '1'); asked = false;
  await syncNow();
}
export async function signOut() {
  revokeToken(); memKeys.clear(); await idbClear();
  Object.values(LS).filter((k) => k !== LS.e2e).forEach((k) => localStorage.removeItem(k));     // remember that encryption was on
  setState('off');
}
export async function enableE2E(pass, confirm) {
  if (!pass || pass.length < 12) throw new Error('Use a passphrase of at least 12 characters.');
  if (new Set(pass).size < 6) throw new Error('That passphrase is too easy to guess. Four or more random words are a good one.');
  if (pass !== confirm) throw new Error('The two passphrases do not match.');
  replacing = isE2E();
  const salt = crypto.getRandomValues(new Uint8Array(16)), key = await deriveKey(pass, salt, ITER), id = hex(salt) + ':' + ITER;
  memKeys.set(id, key); await idbPut(id, key);
  saveKeyInfo({ salt: hex(salt), iter: ITER }); localStorage.setItem(LS.e2e, '1');
  turningOn = true;
  try { await syncNow(); } finally { turningOn = replacing = false; }
}
// On a second device: type the passphrase once to open the encrypted Drive copy.
export async function unlock(pass) {
  if (!hasLiveToken()) throw new Error('Sign in again first.');
  const file = await findFile();
  if (!file) throw new Error('No Drive copy found.');
  const r = await readFile(await download(file.id), pass);            // throws on a wrong passphrase
  if (r.keyinfo) saveKeyInfo(r.keyinfo);
  localStorage.setItem(LS.e2e, '1');
  await syncNow();
}
// Read the encrypted copy with the key we still have, upload it plain, and only then forget the key.
// A Drive copy that is already plain is only read when you say that you did that yourself (mine).
export async function disableE2E(mine = false) {
  wantPlain = true; plainOk = mine;
  try { await syncNow(); } finally { wantPlain = plainOk = false; }
  if (state === 'ok') { localStorage.removeItem(LS.e2e); localStorage.removeItem(LS.keyinfo); memKeys.clear(); await idbClear(); }
  else if (failure?.plain) throw failure;
  else throw new Error(detail || 'Could not turn encryption off. Nothing was changed.');
}

// Ask Google quietly for a new token. Once per lapse: if Google says no, the header asks you to sign in.
let asked = false;
async function renew() {
  if (asked) return;
  asked = true;
  try { await requestToken('none'); asked = false; } catch { setState('needs-signin'); return; }
  await syncNow();
}

// Call once at start. After a refresh the token is usually still there; otherwise try to get one quietly.
export function initSync() {
  if (!isOn()) return;
  setState(hasLiveToken() && lastSync() ? 'ok' : 'syncing');
  if (hasLiveToken()) syncNow(); else renew();
  window.addEventListener('compass-saved', () => { if (hasLiveToken()) schedule(4000); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && hasLiveToken()) schedule(500); });
  setInterval(() => {
    if (document.hidden || !isOn()) return;
    if (hasLiveToken()) syncNow();
    else if (!document.activeElement?.matches('input, textarea, select')) renew();     // Google may open a small window for a moment: not while you type
  }, 5 * 60 * 1000);
}

// For the tests only.
export const _test = {
  async seal(obj, pass) { const salt = crypto.getRandomValues(new Uint8Array(16)); return seal(obj, await deriveKey(pass, salt, ITER), salt, ITER); },
  sealPlain,
  open: async (bytes, pass) => { const r = await readFile(bytes, pass); if (r.needPass) throw new Error('needs passphrase'); return r.obj; },
};
