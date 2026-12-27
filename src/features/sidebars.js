// The two bars beside the page: Focus (left) and Your day (right). Each folds into a thin strip of icons and remembers it.
// Any element with data-bar="left|right" folds or unfolds that bar when clicked.
import { $ } from '../ui/dom.js';
import { readJSON, writeJSON } from '../core/storage.js';

const KEY = 'compass.bars', wide = innerWidth >= 1100;
const open = { left: wide, right: wide, ...readJSON(KEY, {}) };
const apply = () => { for (const n of ['left', 'right']) $('bar-' + n).classList.toggle('shut', !open[n]); };

export function setBar(name, value) {
  if (open[name] === value) return;
  open[name] = value; writeJSON(KEY, open); apply();
}

export function initSidebars() {
  document.querySelectorAll('[data-bar]').forEach((b) => { b.onclick = () => setBar(b.dataset.bar, !open[b.dataset.bar]); });
  // The calendar and the sky measure the space that is left once a bar has moved.
  document.querySelectorAll('.bar-side').forEach((s) => s.addEventListener('transitionend', (e) => { if (e.target === s) window.dispatchEvent(new Event('resize')); }));
  apply();
}
