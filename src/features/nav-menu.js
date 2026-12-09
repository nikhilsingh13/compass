// The "Compass ▾" menu, the "← Now" button and the Escape key.
import { $ } from '../ui/dom.js';
import { go, currentPage, onNavigate } from '../core/router.js';
import { isEditOpen } from '../ui/edit-dialog.js';

function closeMenu() { $('menu').hidden = true; $('brand').setAttribute('aria-expanded', 'false'); }

export function initNavMenu() {
  $('brand').onclick = (e) => {
    e.stopPropagation();
    const open = $('menu').hidden;
    $('menu').hidden = !open; $('brand').setAttribute('aria-expanded', String(open));
  };
  $('menu').querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
  $('btn-exit').onclick = () => go('today');
  document.addEventListener('click', (e) => { if (!$('menu').contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    closeMenu();
    const renaming = e.target.matches && e.target.matches('input.rename');
    if (currentPage() !== 'today' && !isEditOpen() && $('pop').hidden && !renaming) go('today');   // Escape = back home
  });
  onNavigate((page) => { closeMenu(); $('btn-exit').hidden = page === 'today'; });
}
