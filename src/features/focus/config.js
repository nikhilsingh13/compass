// The focus timer's settings (lengths, long-break rhythm, daily goal), remembered in the browser.
import { readJSON, writeJSON } from '../../core/storage.js';

const KEY = 'compass.focuscfg';
export const LEN = { focus: 25, short: 5, long: 15 };          // minutes
export const CFG = { every: 4, autostart: false, daily: 8 };   // long break after N sessions, auto-start, sessions per day goal

const saved = readJSON(KEY, null);
if (saved) { Object.assign(LEN, saved.len); Object.assign(CFG, saved.cfg); }

export const saveFocusConfig = () => writeJSON(KEY, { len: LEN, cfg: CFG });
