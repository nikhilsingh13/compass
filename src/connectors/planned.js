// Connectors that are designed but not built yet. Each one says what it will need, so Settings can show it.
import { el, note } from '../ui/dom.js';

// A "not built yet" settings pane with a checklist of what is needed.
function plannedPane(lines) {
  return (p) => {
    p.append(note('Not built yet. Here is what it needs:'));
    const ul = el('ul', 'steps');
    lines.forEach((l) => ul.append(el('li', null, l)));
    p.append(ul);
  };
}

export const garmin = {
  id: 'garmin', name: 'Garmin', kind: 'metrics', provides: ['sleep.hours', 'sleep.score', 'hr.resting', 'steps', 'weight.kg'],
  blurb: 'Garmin has no easy web connection. The route is Garmin Connect app, then Health Connect, then the Compass Android app.',
  status: () => 'planned',
  pane: plannedPane(['Needs the Compass Android app (a later milestone).',
    'Garmin Connect must write to Health Connect: sleep, heart rate, steps, weight and workouts are included.',
    'Heart rate variability, SpO2 and breathing rate are not shared by Garmin. I could not confirm that the sleep score is included either; sleep hours and stages are.',
    'Until then, use the manual check-in.']),
};
export const withings = {
  id: 'withings', name: 'Withings', kind: 'metrics', provides: ['weight.kg', 'sleep.hours'],
  blurb: 'Weight and sleep from a Withings device, through their free public API.',
  status: () => 'planned',
  pane: plannedPane(['Needs a Withings developer app and OAuth sign-in.',
    'Open question: whether it works without a secret key in the code.',
    'Check whether new accounts need a paid Withings+ plan to share data.']),
};
export const mail = {
  id: 'mail', name: 'Mail digest (local AI)', kind: 'events', provides: [],
  blurb: 'A calm daily summary of your personal mail: what is coming up, what needs a reply, and which senders you keep ignoring.',
  status: () => 'planned',
  pane: plannedPane(['Runs on your own computer with a local model (for example Gemma or Llama through Ollama), so mail never leaves your machine.',
    'Which senders you ignore can be counted from headers alone, with no AI and no message text.',
    'The AI only suggests. It never sends, deletes or creates tasks by itself.',
    'Personal mail only, never work mail.']),
};
export const ghostfolio = {
  id: 'ghostfolio', name: 'Ghostfolio (portfolio)', kind: 'snapshot', provides: [],
  blurb: 'Your portfolio value on the Now page, from your own Ghostfolio.',
  status: () => 'planned',
  pane: plannedPane(['Only reachable from your own private network.', 'Needs a Ghostfolio server of your own.']),
};
