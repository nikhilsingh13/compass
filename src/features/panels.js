// The left (Focus) and right (Conditions) panels: each can shrink to a thin strip of icons and grow back.
// Any element with data-panel="left|right" and data-open="1|0" opens or hides that panel when clicked.
import { $ } from '../ui/dom.js';
import { readJSON, writeJSON } from '../core/storage.js';
import { animateResize } from './calendar/calendar.js';

const KEY = 'compass.panels';
const panels = { left: true, right: true, ...readJSON(KEY, {}) };
const IDS = { left: 'side-left', right: 'side-right' };

function setPanel(name, open) { panels[name] = open; writeJSON(KEY, panels); applyPanels(); }

export function applyPanels() {
  for (const [name, id] of Object.entries(IDS)) $(id).classList.toggle('collapsed', !panels[name]);
  animateResize();                       // the calendar grows or shrinks along with the panels
}

export function initPanels() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-panel]');
    if (b) setPanel(b.dataset.panel, b.dataset.open === '1');
  });
}
