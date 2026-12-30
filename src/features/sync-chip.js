// The small "Synced / Syncing… / Sign in to sync" chip in the header.
import { $ } from '../ui/dom.js';
import { getState, getMessage, lastSync, signIn } from '../sync/sync.js';
import { openSettings } from '../pages/settings.js';

const COLOUR = { ok: 'ok', error: 'err', syncing: '' };     // anything else (needs sign-in, passphrase) is amber
const TEXT = { ok: 'Synced', syncing: 'Syncing…', 'needs-signin': 'Sign in to sync', 'needs-passphrase': 'Passphrase needed', error: 'Sync problem' };

function draw() {
  const chip = $('sync-chip'), st = getState();
  chip.hidden = st === 'off';
  chip.className = 'chip ' + (COLOUR[st] ?? 'warn');
  chip.textContent = TEXT[st] || '';
  chip.title = getMessage() || (lastSync() ? 'Last synced ' + new Date(lastSync()).toLocaleString([], { hour12: false }) : '');
}

export function initSyncChip() {
  $('sync-chip').onclick = () => {
    if (getState() === 'needs-signin') signIn().catch(() => {});
    else openSettings('google');
  };
  // A sync in the background takes a moment: only say "Syncing…" when it lasts, so the chip does not flicker.
  let slow = null;
  window.addEventListener('compass-sync-state', () => {
    clearTimeout(slow);
    if (getState() === 'syncing') slow = setTimeout(draw, 2000); else draw();
  });
}
