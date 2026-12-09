// Every data source plugs in the same way. A connector is an object:
//   id, name, blurb       : what it is called and says in Settings
//   kind                  : 'metrics' (numbers per day), 'snapshot' (right-now card), 'events' (timeline) or 'sync'
//   provides              : which metrics it can supply (keys of METRICS)
//   status()              : 'on' | 'off' | 'planned'
//   read(date, metric)    : the value for that day, or null          (metrics connectors only)
//   pane(parent)          : draws its Settings page
// To add a source: make a file here, then add it to CONNECTORS below.
import { manual } from './manual.js';
import { weather } from './weather.js';
import { google } from './google.js';
import { garmin, withings, mail, ghostfolio } from './planned.js';

export const METRICS = {
  'sleep.hours': 'Hours slept', 'sleep.score': 'Sleep score', 'sleep.quality': 'Sleep quality (1-5)', mood: 'Mood / energy (1-5)',
  'hr.resting': 'Resting heart rate', steps: 'Steps', 'weight.kg': 'Weight',
};

export const CONNECTORS = [manual, weather, garmin, withings, google, mail, ghostfolio];

// Best value for a metric on a day: { v, by } or null. Devices win; the manual check-in is only the fallback.
export function metricFrom(date, metric) {
  const bySource = [...CONNECTORS].sort((a, b) => (a.id === 'manual') - (b.id === 'manual'));
  for (const c of bySource) {
    if (c.status() === 'on' && c.read) { const v = c.read(date, metric); if (v != null) return { v, by: c.name }; }
  }
  return null;
}
