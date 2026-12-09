// Connector: the daily check-in you type yourself (hours slept, sleep quality, mood).
import { note, checkRow } from '../ui/dom.js';
import { state } from '../core/state.js';
import { settings, saveSettings } from '../core/settings.js';

export const manual = {
  id: 'manual', name: 'Manual check-in', kind: 'metrics', provides: ['sleep.hours', 'sleep.quality', 'mood'],
  blurb: 'You type it in once a day. It is the first connector, and it starts building your history today.',
  status: () => 'on',
  read: (date, metric) => {
    const d = state.days[date] || {};
    return ({ 'sleep.hours': d.sleep, 'sleep.quality': d.quality, mood: d.mood })[metric] ?? null;
  },
  pane(p) {
    p.append(checkRow('Ask for sleep quality', settings.manual.quality, (v) => { settings.manual.quality = v; saveSettings(); }));
    p.append(checkRow('Ask for mood / energy', settings.manual.mood, (v) => { settings.manual.mood = v; saveSettings(); }));
    p.append(note(`Check-ins stored on this device: ${Object.keys(state.days).length}. The form lives on the Daily data page.`));
  },
};
