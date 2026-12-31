// Compass starts here. This file only wires the pieces together; each piece lives in its own file.
//
//   db/          the SQLite database (in a worker) .......... db.js, db-worker.js
//   sync/        Google sign-in and Drive sync ............. sync.js (+ google-auth, drive, crypto, keystore)
//   core/        data in memory and what you can do to it ... state.js, model.js, router.js, dates.js, settings.js
//   ui/          drawing helpers used by many pages ......... dom.js, widgets.js, lists.js, edit-dialog.js
//   features/    parts of the screen outside the pages ...... calendar/, focus/, sky.js, sidebars.js, conditions.js, quick-add.js, task-finder.js, backup.js, header bits
//   connectors/  data sources (manual, weather, Google...) ... index.js lists them
//   pages/       one file per page ......................... now, daily, tasks (with directions), journal, settings (with focus)
import { db } from './db/db.js';
import { setData, onChange, notify } from './core/state.js';
import { registerPages, startRouter, refresh as refreshPage } from './core/router.js';
import { showBanner } from './ui/dom.js';
import { initEditDialog } from './ui/edit-dialog.js';
import { initSync } from './sync/sync.js';

import { initAppearance } from './features/appearance.js';
import { initSidebars } from './features/sidebars.js';
import { initConditions } from './features/conditions.js';
import { initNavMenu } from './features/nav-menu.js';
import { initQuickAdd } from './features/quick-add.js';
import { initSyncChip } from './features/sync-chip.js';
import { initCalendar, refreshCalendar } from './features/calendar/calendar.js';
import { initAppointments } from './features/calendar/appointments.js';
import { initDayPopover, suspendPopover } from './features/calendar/day-popover.js';
import { initTimer, refreshTimer } from './features/focus/timer.js';
import { initHelper } from './connectors/helper.js';
import { initLocalCopy } from './features/local-copy.js';
import { initPlace } from './connectors/place.js';
import { initSideways } from './features/scene/sideways.js';
import { initMusic } from './features/focus/music.js';

import * as now from './pages/now.js';
import * as daily from './pages/daily.js';
import * as tasks from './pages/tasks.js';
import * as journal from './pages/journal.js';
import * as settings from './pages/settings.js';

// 1. Open the database and load your data.
const boot = await db.open();
if (boot.mode !== 'sqlite') {
  showBanner(/access handle|locked|NoModificationAllowed/i.test(boot.problem || '')
    ? 'Compass is open in another tab. Close the other tab and reload. Changes made in this tab will NOT reach your main data.'
    : 'This browser cannot use the database (' + (boot.problem || 'unknown') + '). Compass is using simple browser storage instead.');
}
window.addEventListener('compass-save-error', (e) => showBanner('Could not save: ' + e.detail + '. Use Export to keep a copy.'));
setData(boot);

// 2. Redraw everything whenever the data changes.
// Each step runs by itself: when one trips over damaged data, the others still work, and above all sync, Settings and the backup.
let warned = false;
function safely(...steps) {
  for (const step of steps) {
    try { step(); } catch (e) {
      reportError(e);
      if (!warned) { warned = true; showBanner('A part of Compass could not start: ' + e.message + '. The rest works. Settings has a backup of your data.'); }
    }
  }
}
function render() {
  let reopenPopover = () => {};
  safely(() => { reopenPopover = suspendPopover(); }, refreshTimer, refreshPage, refreshCalendar, () => reopenPopover());
}
onChange(render);
window.addEventListener('compass-synced', (e) => { setData(e.detail); notify(); });   // another device's changes arrived

// 3. Switch the pieces on. (The order of the two Escape-key handlers matters: day-popover first, then nav-menu.)
registerPages({ calendar: {}, today: now, daily, tasks, journal, settings });
safely(initSidebars, initAppearance, initQuickAdd, initEditDialog, initConditions, initTimer, initMusic, now.initNow,
  initDayPopover, initCalendar, initAppointments, initNavMenu, initSyncChip, settings.initSettings);
render();
safely(startRouter, initLocalCopy, initSync, initPlace, initHelper, initSideways);



