// Which page is showing. Pages register themselves; go('tasks') shows one; refresh() redraws the current one.
import { $ } from '../ui/dom.js';

const pages = {};            // name -> { render(root), wide }
let current = 'calendar', pendingFocus = null;
const hooks = [];            // functions called after every navigation: fn(pageName)

export const registerPages = (map) => Object.assign(pages, map);
export const currentPage = () => current;
export const onNavigate = (fn) => hooks.push(fn);
// After the next redraw, put the cursor back in the input of the form with this data-key.
export const focusAfterRender = (key) => { pendingFocus = key; };

export function refresh() {
  const page = pages[current];
  if (!page || !page.render) return;       // the calendar draws itself
  const root = $('view-' + current), keepScroll = root.scrollTop;
  root.replaceChildren();
  root.classList.toggle('wide', !!page.wide);
  try { page.render(root); } catch (e) { reportError(e); const p = document.createElement('p'); p.className = 'muted'; p.textContent = 'This page could not be shown: ' + e.message; root.append(p); }      // the other pages still open
  root.scrollTop = keepScroll;
  if (pendingFocus) {
    const key = pendingFocus; pendingFocus = null;
    root.querySelector(`[data-key="${CSS.escape(key)}"] input`)?.focus();
  }
}

export function go(name) {
  if (name === 'directions') name = 'tasks';      // Goals used to be a page of its own
  if (!(name in pages)) name = 'today';    // Now is the home page
  current = name;
  Object.keys(pages).forEach((v) => { $('view-' + v).hidden = v !== name; });
  refresh();
  hooks.forEach((fn) => fn(name));
  if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
}

export function startRouter() {
  window.addEventListener('hashchange', () => go(location.hash.slice(1)));
  go(location.hash.slice(1));
}
