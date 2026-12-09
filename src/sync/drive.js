// Talks to Google Drive, only inside the hidden app folder (Compass cannot see any other file in the Drive).
import { accessToken, forgetToken } from './google-auth.js';

const FILE = 'compass-sync.bin';
const API = 'https://www.googleapis.com/drive/v3/files';

async function call(url, opts) {
  const r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + accessToken(), ...((opts && opts.headers) || {}) } });
  if (r.status === 401) { forgetToken(); const e = new Error('signin'); e.signin = true; throw e; }   // token lapsed: ask the user to sign in again
  if (!r.ok) throw new Error('Google Drive said ' + r.status + '.');
  return r;
}
export async function findFile() {
  const j = await (await call(`${API}?spaces=appDataFolder&q=${encodeURIComponent(`name='${FILE}'`)}&fields=files(id)`)).json();
  return (j.files && j.files[0]) || null;
}
export const download = async (id) => new Uint8Array(await (await call(`${API}/${id}?alt=media`)).arrayBuffer());
export async function upload(id, bytes) {
  if (!id) id = (await (await call(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: FILE, parents: ['appDataFolder'] }) })).json()).id;
  await call(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes });
}
