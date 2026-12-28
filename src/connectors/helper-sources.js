// Connectors that need the helper: Garmin, Withings, mail digest and Ghostfolio. This file has their Settings pages.
// Garmin and Withings numbers are kept in the database, so they also reach your other devices through Drive sync.
// Mail and portfolio are shown only on the computer that runs the helper, and are never stored or synced.
import { el, button, note } from '../ui/dom.js';
import { state } from '../core/state.js';
import { helper, refreshHelper } from './helper.js';

// A list by source, day and metric, made anew only when the numbers change: a year of them is quick to look up.
let madeFrom = null, rows = new Map(), sources = new Set();
function look() {
  if (madeFrom !== state.metrics) { madeFrom = state.metrics; rows = new Map(madeFrom.map((m) => [`${m.source} ${m.date} ${m.metric}`, m.value])); sources = new Set(madeFrom.map((m) => m.source)); }
  return rows;
}
const hasRows = (id) => { look(); return sources.has(id); };

function pane(id, extra) {
  return (p) => {
    const connected = helper.sources[id];
    if (helper.errors[id]) p.append(el('p', null, 'Problem: ' + helper.errors[id]));
    if (connected) p.append(note('Connected on this computer.'), button('Refresh', refreshHelper));
    else if (helper.on) {
      p.append(note('Not connected yet. In a terminal, in the Compass folder, run:'), el('pre', null, `python3 backend/setup.py ${id}`),
        note('Your login is kept on this computer, outside the Compass folder. Then restart scripts/serve.py and reload this page.'));
    } else p.append(note(hasRows(id) ? 'The numbers shown here came through sync, from your phone or from the computer that runs the helper.'
      : 'Needs the helper, which runs on your own computer: start Compass there with python3 scripts/serve.py and open http://localhost:8000.'));
    if (extra) extra(p);
  };
}

const device = (id, name, provides, blurb) => ({
  id, name, kind: 'metrics', provides, blurb,
  status: () => (helper.sources[id] || hasRows(id) ? 'on' : 'off'),
  read: (date, metric) => look().get(`${id} ${date} ${metric}`) ?? null,
  pane: pane(id),
});

export const garmin = device('garmin', 'Garmin', ['sleep.hours', 'sleep.score', 'body.battery', 'hr.resting', 'steps', 'workout', 'weight.kg', 'sleep.start', 'sleep.end', 'sleep.deep', 'sleep.rem', 'sleep.stress', 'spo2', 'breathing', 'body.now', 'kcal', 'distance', 'floors', 'hr.min', 'hr.max', 'stress.day', 'spo2.min', 'breathing.day', 'synced'],
  'Sleep, Body Battery, resting heart rate, steps and weight, through Garmin\'s official Personal API. You make the key yourself on connect.garmin.com; it expires after the time you choose, and then you make a new one.');
export const withings = device('withings', 'Withings', ['weight.kg', 'body.fat', 'body.fatkg', 'body.muscle', 'body.water', 'body.bone', 'body.visceral', 'body.age', 'body.kcal', 'scale.pulse', 'sleep.hours', 'sleep.score'],
  'Weight and sleep from a Withings device, through their public API. Needs your own free Withings developer app.');

// What the private phone app reads from Health Connect and no device above covers.
export const phone = {
  ...device('phone', 'Phone', ['meditation'], 'Meditation minutes from the apps on your phone, read by the Compass phone app through Health Connect.'),
  pane: (p) => p.append(note(hasRows('phone') ? 'The numbers came from your phone.' : 'Nothing has come from your phone yet.')),
};

function list(p, title, items, line) {
  if (!items.length) return;
  const ul = el('ul', 'steps');
  items.forEach((x) => ul.append(el('li', null, line(x))));
  p.append(el('h4', null, title), ul);
}
export const mail = {
  id: 'mail', name: 'Mail digest', kind: 'events', provides: [],
  blurb: 'What may need a reply, what you are waiting for, and which senders you never open. Reads senders and subjects only, never the text, and cannot send, change or delete anything. Personal mail only.',
  status: () => (helper.sources.mail ? 'on' : 'off'),
  pane: pane('mail', (p) => {
    const m = helper.mail;
    if (!m) return;
    const line = (x) => `${x.who}: ${x.subject} (${x.date})`;
    list(p, m.byModel ? 'May need a reply (picked by the local model)' : 'May need a reply (newest first)', m.reply, line);
    if (m.more) p.append(note(`${m.more} more mail(s) from people this week.`));
    list(p, 'You are waiting for an answer', m.waiting, line);
    list(p, 'Never opened in the last 30 days', m.ignored, (x) => `${x.who}: ${x.count} mails`);
    if (!m.reply.length && !m.waiting.length && !m.ignored.length) p.append(note('Nothing to report.'));
  }),
};

// The line under a goal or direction about becoming a millionaire; '' for any other name or without a portfolio.
export function millionLine(name, portfolio) {
  if (!portfolio || !/million|\b1\s?M\b/i.test(name)) return '';
  const pct = Math.max(0, portfolio.value / 1e6 * 100);
  return `${Math.round(portfolio.value).toLocaleString('en')} ${portfolio.currency} of 1,000,000: ${pct.toFixed(1)}% there (Ghostfolio)`.replace('  ', ' ');
}
export const ghostfolio = {
  id: 'ghostfolio', name: 'Ghostfolio', kind: 'snapshot', provides: [],
  blurb: 'Shows how close you are to a million, under any goal or direction with "million" or "1M" in its name. Reads one number from your own Ghostfolio server.',
  status: () => (helper.sources.ghostfolio ? 'on' : 'off'),
  pane: pane('ghostfolio', (p) => { if (helper.portfolio) p.append(el('p', null, millionLine('1M', helper.portfolio))); }),
};
