// Remembers the encryption key on THIS device only.
// IndexedDB can store a CryptoKey object without ever exposing its bytes (the key is "non-extractable").
export const memKeys = new Map();                    // "salt:iterations" -> CryptoKey, for this page load

const openIdb = () => new Promise((res, rej) => {
  const r = indexedDB.open('compass-keys', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('k');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function idbDo(mode, fn) {
  try {
    const db = await openIdb();
    return await new Promise((res, rej) => { const q = fn(db.transaction('k', mode).objectStore('k')); q.onsuccess = () => res(q.result ?? null); q.onerror = () => rej(q.error); });
  } catch { return null; }
}
const idbGet = (k) => idbDo('readonly', (s) => s.get(k));
export const idbPut = (k, v) => idbDo('readwrite', (s) => s.put(v, k));
export const idbClear = () => idbDo('readwrite', (s) => s.clear());
export const findKey = async (id) => memKeys.get(id) || idbGet(id);
