// The two bars beside the page: Focus (left) and Your day (right). Each folds into a thin strip of icons and remembers it.
// On a phone they are two rows under Today, closed until you press them.
// Any element with data-bar="left|right" folds or unfolds that bar when clicked.
import { $ } from '../ui/dom.js';
import { readJSON, writeJSON } from '../core/storage.js';

export const small = () => innerWidth <= 800;
const KEY = small() ? 'compass.bars.small' : 'compass.bars', NAMES = { left: 'Focus', right: 'Your day' }, wide = innerWidth >= 1100;
const open = { left: wide, right: wide, ...readJSON(KEY, {}) };
const apply = () => {
  for (const n of ['left', 'right']) {
    const bar = $('bar-' + n), b = bar.querySelector('.bhead button');
    bar.classList.toggle('shut', !open[n]);
    b.title = open[n] ? 'Hide' : 'Open'; b.setAttribute('aria-label', `${b.title} ${NAMES[n]}`); b.setAttribute('aria-expanded', String(open[n]));
  }
};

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
