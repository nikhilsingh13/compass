// Connector: Google Drive sync. This is its Settings pane; the sync engine itself lives in src/sync/.
import { el, button, note, input } from '../ui/dom.js';
import * as sync from '../sync/sync.js';
import { refresh } from '../core/router.js';

const STATE_LABEL = { ok: 'Synced', syncing: 'Syncing…', 'needs-signin': 'Signed out for now: press Sign in again', 'needs-passphrase': 'Waiting for your encryption passphrase', error: 'Problem' };

function passwordBox(placeholder, label) {
  const i = input('password', { placeholder, autocomplete: 'off' });
  i.setAttribute('aria-label', label);
  return i;
}

async function turnOff() {
  if (!confirm('Turn off end-to-end encryption? The Drive copy will be protected by your Google account only.')) return;
  try { await sync.disableE2E(); }
  catch (e) {
    if (!e.plain || !confirm('The Drive copy is already without encryption. Did you turn encryption off yourself on another device? If not, press Cancel: somebody may have replaced the file.')) throw e;
    await sync.disableE2E(true);
  }
  refresh();
}
function pane(p) {
  const st = sync.getState(), msg = note('');
  // A button that disables itself while it works and shows any error under it.
  const guarded = (label, fn, cls) => {
    const b = button(label, async () => { b.disabled = true; msg.textContent = ''; try { await fn(); } catch (e) { msg.textContent = e.message; } finally { b.disabled = false; } }, cls);
    return b;
  };

  if (st === 'off') {
    p.append(el('p', null, 'Sign in with Google to keep your tasks in step across your devices. Compass stores one file in a hidden folder of your own Drive that only Compass can open. It cannot see anything else in your Drive.'),
      guarded('Sign in with Google', () => sync.signIn(), 'primary'), msg);
    if (sync.getMessage()) msg.textContent = sync.getMessage();      // why the last try failed: the page was redrawn meanwhile
    return;
  }

  p.append(el('p', null, (STATE_LABEL[st] || st) + (sync.lastSync() && st === 'ok' ? ' · last ' + new Date(sync.lastSync()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) : '')));
  if (sync.getMessage()) p.append(note(sync.getMessage()));
  const controls = el('div', 'controls');
  controls.append(
    guarded(st === 'needs-signin' ? 'Sign in again' : 'Sync now', () => (st === 'needs-signin' ? sync.signIn() : sync.syncNow()), 'primary'),
    button('Sign out', async () => { if (confirm('Sign out and stop syncing? Your data stays on this device and in Drive.')) { await sync.signOut(); refresh(); } }));
  p.append(controls, msg);

  p.append(el('h4', null, 'End-to-end encryption'));
  if (st === 'needs-passphrase') {
    const pass = passwordBox('Passphrase', 'Passphrase');
    p.append(note('The Drive copy is encrypted. Enter your passphrase once to unlock it on this device.'), pass,
      guarded('Unlock', async () => { await sync.unlock(pass.value); pass.value = ''; refresh(); }, 'primary'));
  } else if (sync.isE2E() && !sync.isKeyless()) {
    p.append(note('On. Only your passphrase can open the Drive copy, and this device remembers the key. If you forget the passphrase, the Drive copy cannot be recovered (your local data is unaffected).'),
      guarded('Turn off encryption', turnOff));
  } else {
    if (sync.isKeyless()) p.append(guarded('Turn off encryption', turnOff));
    const pass = passwordBox('Passphrase (12+ characters)', 'Passphrase'), again = passwordBox('Repeat passphrase', 'Repeat passphrase');
    p.append(note('Off. The Drive copy is protected by your Google account. Turn this on for a passphrase only you know, so even Google cannot read it. Older unencrypted versions may stay in Drive version history for about 30 days.'), pass, again,
      guarded('Turn on encryption', async () => { await sync.enableE2E(pass.value, again.value); pass.value = again.value = ''; refresh(); }));
  }
}

export const google = {
  id: 'google', name: 'Google Drive sync', kind: 'sync', provides: [],
  blurb: 'Keeps your data in step across devices through one file in a hidden folder of your own Drive. It is protected by your Google account; turn on end-to-end encryption below so that only you can read it.',
  status: () => (sync.isOn() && sync.getState() !== 'needs-signin' ? 'on' : 'off'),
  pane,
};
