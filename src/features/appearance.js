// Dark / light theme and full screen (the two buttons in the header).
import { $ } from '../ui/dom.js';

const KEY = 'compass.theme';
const applyTheme = (t) => document.documentElement.setAttribute('data-theme', t);

export function initAppearance() {
  applyTheme(localStorage.getItem(KEY) || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  $('btn-theme').onclick = () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next); localStorage.setItem(KEY, next);
  };
  $('btn-full').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  };
}
