// Settings: a list on the left (Now page, Focus, and one entry per connector) and its page on the right.
import { el, note, checkRow, button } from '../ui/dom.js';
import { render as renderFocus } from './focus.js';
import { settings, saveSettings } from '../core/settings.js';
import { currentPage, go, refresh } from '../core/router.js';
import { CONNECTORS, METRICS } from '../connectors/index.js';
import { onWeatherChange } from '../connectors/weather.js';

export const wide = true;

const STATUS_LABEL = { on: 'On', off: 'Off', planned: 'Planned' };
let tab = 'now';

export function openSettings(which) { tab = which; go('settings'); }

function nowPane(p) {
  p.append(el('h3', 'ptitle', 'Now page'),
    note('Choose what appears on the Now page and in the Conditions panel. A widget whose source is off shows a hint instead of data.'));
  [['next', 'Next-up task'], ['weather', 'Weather widget (needs the Weather connector)'], ['daylight', 'Daylight widget (needs the Weather connector)'], ['sleep', 'Sleep widget']]
    .forEach(([k, label]) => p.append(checkRow(label, settings.now[k], (v) => { settings.now[k] = v; saveSettings(); })));
}

function connectorPane(p) {
  const c = CONNECTORS.find((x) => x.id === tab && x.status() !== 'planned') || CONNECTORS[0], status = c.status();
  const head = el('div', 'head');
  head.append(el('h3', 'ptitle', c.name), el('span', 'badge2 ' + status, STATUS_LABEL[status]));
  p.append(head, note(c.blurb),
    note('Kind: ' + c.kind + (c.provides.length ? '. Provides: ' + c.provides.map((m) => METRICS[m]).join(', ') : '')));
  c.pane(p);
}

export function render(root) {
  const nav = el('div', 'snav'), pane = el('div', 'spane');
  const item = (id, label, status) => {
    const b = button('', () => { tab = id; refresh(); }, id === tab ? 'on' : '');
    if (status) b.append(el('span', 'dot ' + status));
    b.append(document.createTextNode(label));
    nav.append(b);
  };
  nav.append(el('div', 'ngroup', 'General'));
  item('now', 'Now page'); item('focus', 'Focus');
  nav.append(el('div', 'ngroup', 'Connectors'));
  // Connectors that are not built yet stay out of the list; one line names them.
  CONNECTORS.filter((c) => c.status() !== 'planned').forEach((c) => item(c.id, c.name, c.status()));
  const later = CONNECTORS.filter((c) => c.status() === 'planned').map((c) => c.name);
  if (later.length) nav.append(el('div', 'muted later', 'Coming later: ' + later.join(', ')));

  if (tab === 'now') nowPane(pane);
  else if (tab === 'focus') renderFocus(pane);
  else connectorPane(pane);

  const wrap = el('div', 'settings');
  wrap.append(nav, pane);
  root.append(el('h2', 'page-title', 'Settings'), wrap);
}

// Keep a connector's page up to date while it is open (but never while you are typing a passphrase).
export function initSettings() {
  onWeatherChange(() => { if (currentPage() === 'settings' && tab === 'weather') refresh(); });
  window.addEventListener('compass-sync-state', () => {
    if (currentPage() === 'settings' && tab === 'google' && !(document.activeElement && document.activeElement.type === 'password')) refresh();
  });
}
