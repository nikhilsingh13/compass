// Tiny wrappers around localStorage, for small things (settings, panel state). Tasks live in the database.
export function readJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
export const writeJSON = (key, value) => localStorage.setItem(key, JSON.stringify(value));
