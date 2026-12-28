// Every data source plugs in the same way. A connector is an object:
//   id, name, blurb       : what it is called and says in Settings
//   kind                  : 'metrics' (numbers per day), 'snapshot' (right-now card), 'events' (timeline) or 'sync'
//   provides              : which metrics it can supply (keys of METRICS)
//   status()              : 'on' | 'off'
//   read(date, metric)    : the value for that day, or null          (metrics connectors only)
//   pane(parent)          : draws its Settings page
// To add a source: make a file here, then add it to CONNECTORS below.
import { state } from '../core/state.js';
import { ymd, lastDays } from '../core/dates.js';
import { manual } from './manual.js';
import { weather } from './weather.js';
import { google } from './google.js';
import { garmin, withings, phone, mail, ghostfolio } from './helper-sources.js';

export const METRICS = {
  'sleep.hours': 'Hours slept', 'sleep.score': 'Sleep score', 'body.now': 'Body Battery', 'body.battery': 'Body Battery on waking', 'sleep.quality': 'Sleep quality (1-5)', mood: 'How you felt (1-5)',
  'hr.resting': 'Resting heart rate', steps: 'Steps', 'weight.kg': 'Weight',
  'body.fat': 'Body fat', 'body.fatkg': 'Fat', 'body.muscle': 'Muscle', 'body.water': 'Water', 'body.bone': 'Bone', 'body.visceral': 'Visceral fat', 'body.age': 'Metabolic age', 'body.kcal': 'Calories burned at rest', 'scale.pulse': 'Pulse on the scale',
  workout: 'Workout', meditation: 'Meditation',
  'sleep.start': 'Fell asleep', 'sleep.end': 'Woke up', 'sleep.deep': 'Deep sleep', 'sleep.rem': 'REM sleep', 'sleep.stress': 'Stress while asleep', spo2: 'Blood oxygen', breathing: 'Breathing while asleep',
  kcal: 'Calories burned', distance: 'Distance', floors: 'Floors climbed', 'hr.min': 'Lowest heart rate', 'hr.max': 'Highest heart rate', 'stress.day': 'Stress today', 'spo2.min': 'Lowest blood oxygen', 'breathing.day': 'Breathing while awake', synced: 'Last watch sync',
};

export const CONNECTORS = [manual, weather, garmin, withings, phone, google, mail, ghostfolio];

// Has a device measured your sleep lately? Then there is nothing to type in by hand.
export const sleepIsMeasured = () => { const from = ymd(lastDays(14)[0]); return state.metrics.some((m) => m.metric === 'sleep.hours' && m.date >= from); };

// Best value for a metric on a day: { v, by } or null. Devices win; the manual check-in is only the fallback.
export function metricFrom(date, metric) {
  const bySource = [...CONNECTORS].sort((a, b) => (a.id === 'manual') - (b.id === 'manual'));
  for (const c of bySource) {
    if (c.status() === 'on' && c.read) { const v = c.read(date, metric); if (v != null) return { v, by: c.name }; }
  }
  return null;
}
