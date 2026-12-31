// Settings: a list on the left (Today page, Focus, Backup, and one entry per connector) and its page on the right.
import { el, note, checkRow, button } from '../ui/dom.js';
import { render as renderFocus } from './focus.js';
import { exportBackup, pickBackup } from '../features/backup.js';
import { copyLine } from '../features/local-copy.js';
import { notify } from '../core/state.js';
import { settings, saveSettings } from '../core/settings.js';
import { currentPage, go, refresh } from '../core/router.js';
import { CONNECTORS, METRICS } from '../connectors/index.js';
import { onWeatherChange } from '../connectors/weather.js';
import { onHelperChange } from '../connectors/helper.js';

export const wide = true;

const STATUS_LABEL = { on: 'On', off: 'Off' };
let tab = 'now';

export function openSettings(which) { tab = which; go('settings'); }

function nowPane(p) {
  p.append(el('h3', 'ptitle', 'Today page'), note('Choose what may appear. Sources that are not connected are left out.'));
  [['ai', 'Advice from the local model (only on the computer that runs it)'], ['verse', 'A verse for the day, in Sanskrit with its meaning'], ['scene', 'A living scene with your weather when you turn the phone sideways'], ['sleep', 'Sleep and body numbers'], ['weather', 'Weather'], ['daylight', 'Daylight'], ['mail', 'Mails that may need a reply (only on the computer that runs the helper)']]
    .forEach(([k, label]) => p.append(checkRow(label, settings.now[k], (v) => { settings.now[k] = v; saveSettings(); notify(); })));
}

function backupPane(p) {
  const row = el('div', 'actions'), save = button('Download a backup', exportBackup, 'primary'), load = button('Load a backup', pickBackup);
  save.id = 'btn-export'; load.id = 'btn-import';
  row.append(save, load);
  p.append(el('h3', 'ptitle', 'Backup'), note('One file with your tasks, goals, journal, focus sessions, settings and what you entered by hand. Numbers from Garmin and Withings are not in it. Loading adds what is missing; it never removes anything.'), row);
  p.append(el('h3', null, 'By itself'), note(copyLine()));
}

// The phone app adds its own page here: a name, what to draw, and whether it is on.
const extra = [];
export function addPane(id, label, draw, status) { extra.push({ id, label, draw, status }); if (currentPage() === 'settings') refresh(); }

function connectorPane(p) {
  const c = CONNECTORS.find((x) => x.id === tab) || CONNECTORS[0], status = c.status();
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
  item('now', 'Today page'); item('focus', 'Focus'); item('backup', 'Backup');
  extra.forEach((x) => item(x.id, x.label, x.status()));
  nav.append(el('div', 'ngroup', 'Connectors'));
  CONNECTORS.forEach((c) => item(c.id, c.name, c.status()));

  if (tab === 'now') nowPane(pane);
  else if (tab === 'focus') renderFocus(pane);
  else if (tab === 'backup') backupPane(pane);
  else if (extra.some((x) => x.id === tab)) extra.find((x) => x.id === tab).draw(pane);
  else connectorPane(pane);

  const wrap = el('div', 'settings');
  wrap.append(nav, pane);
  root.append(el('h2', 'page-title', 'Settings'), wrap);
}

// Keep a connector's page up to date while it is open (but never while you are typing a passphrase).
export function initSettings() {
  onWeatherChange(() => { if (currentPage() === 'settings' && tab === 'weather') refresh(); });
  onHelperChange(() => { if (currentPage() === 'settings' && ['garmin', 'withings', 'mail', 'ghostfolio'].includes(tab)) refresh(); });
  window.addEventListener('compass-sync-state', () => {
    if (currentPage() === 'settings' && tab === 'google' && !(document.activeElement && document.activeElement.type === 'password')) refresh();
  });
}
