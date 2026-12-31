// User preferences (what the Today page shows, weather options). Small, so they live in localStorage.
import { readJSON, writeJSON } from './storage.js';

const KEY = 'compass.settings';
const DEFAULTS = {
  now: { ai: true, mail: true, weather: true, daylight: true, sleep: true, verse: true, hindi: false, scene: true },
  manual: { quality: true, mood: true },
  weather: { enabled: false, lat: null, lon: null, place: '', auto: false, units: 'C' },
};

export const settings = structuredClone(DEFAULTS);
const saved = readJSON(KEY, null);
if (saved) for (const k of Object.keys(DEFAULTS)) settings[k] = { ...DEFAULTS[k], ...(saved[k] || {}) };

export const saveSettings = () => writeJSON(KEY, settings);
