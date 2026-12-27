// The page links (top on a computer, bottom on a phone) and the Escape key.
import { $ } from '../ui/dom.js';
import { go, currentPage, onNavigate } from '../core/router.js';

export function initNavMenu() {
  const links = [...document.querySelectorAll('[data-go]')];
  links.forEach((b) => { b.onclick = () => go(b.dataset.go); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const typing = e.target.matches && e.target.matches('input, textarea, select');
    if (currentPage() !== 'today' && !document.querySelector('dialog[open]') && $('pop').hidden && !typing) go('today');   // Escape = back home
  });
  onNavigate((page) => links.forEach((b) => { if (b.dataset.go === page) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }));
}
