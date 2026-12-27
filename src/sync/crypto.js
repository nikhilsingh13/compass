// The sync file format and its encryption. Knows nothing about Google or the database.
//   CPS0 + gzip(JSON)                              : plain (still private: it sits in your own Drive)
//   CPS1 + salt + iterations + iv + AES-GCM(gzip)  : end-to-end encrypted with a passphrase; the header is authenticated
import { memKeys, idbPut, findKey } from './keystore.js';

export const ITER = 600000;                          // PBKDF2 rounds for new passphrases
const MIN_ITER = 200000, MAX_ITER = 3000000;         // refuse files outside this range
const MAGIC_E = [0x43, 0x50, 0x53, 0x31];            // "CPS1" encrypted
const MAGIC_P = [0x43, 0x50, 0x53, 0x30];            // "CPS0" plain
const enc = new TextEncoder(), dec = new TextDecoder();

export const hex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, '0')).join('');
export const unhex = (s) => Uint8Array.from(s.match(/../g) || [], (h) => parseInt(h, 16));
const startsWith = (b, magic) => magic.every((x, i) => b[i] === x);

export async function deriveKey(pass, salt, iter) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const gzip = (obj) => pipe(enc.encode(JSON.stringify(obj)), new CompressionStream('gzip'));
const gunzip = async (bytes) => JSON.parse(dec.decode(await pipe(bytes, new DecompressionStream('gzip'))));

export async function sealPlain(obj) {
  const z = await gzip(obj), out = new Uint8Array(4 + z.length);
  out.set(MAGIC_P, 0); out.set(z, 4);
  return out;
}
export async function seal(obj, key, salt, iter) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const head = new Uint8Array(24); head.set(MAGIC_E, 0); head.set(salt, 4); new DataView(head.buffer).setUint32(20, iter);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: head }, key, await gzip(obj)));
  const out = new Uint8Array(36 + ct.length); out.set(head, 0); out.set(iv, 24); out.set(ct, 36);
  return out;
}

// Read a file. pass given: derive the key from it (and remember it if it works). No pass: use the remembered key.
// Returns { obj, keyinfo } or { needPass: true }.
export async function readFile(bytes, pass) {
  if (startsWith(bytes, MAGIC_P)) return { obj: await gunzip(bytes.slice(4)), plain: true };
  if (bytes.length < 53 || !startsWith(bytes, MAGIC_E)) throw new Error('That file is not a Compass sync file.');
  const head = bytes.slice(0, 24), salt = head.slice(4, 20), iter = new DataView(head.buffer).getUint32(20), id = hex(salt) + ':' + iter;
  if (iter < MIN_ITER || iter > MAX_ITER) throw new Error('Sync file has unusual settings; refusing to open it.');
  const key = pass ? await deriveKey(pass, salt, iter) : await findKey(id);
  if (!key) return { needPass: true };
  let plain;
  try { plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(24, 36), additionalData: head }, key, bytes.slice(36))); }
  catch { throw new Error(pass ? 'Wrong passphrase, or the file was changed. Nothing was overwritten.' : 'Could not decrypt the Drive copy. Re-enter your passphrase in Settings.'); }
  memKeys.set(id, key);
  if (pass) await idbPut(id, key);
  return { obj: await gunzip(plain), keyinfo: { salt: hex(salt), iter } };
}
