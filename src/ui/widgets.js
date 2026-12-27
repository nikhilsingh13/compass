// Small pieces that several pages use: an add-box, rename-in-place, a progress ring, a 1-5 picker.
import { el, button, input } from './dom.js';
import { focusAfterRender } from '../core/router.js';
import { notify } from '../core/state.js';

// A one-line "type and press Enter" form. key identifies it so the cursor returns after the page redraws.
export function addForm(key, placeholder, onSubmit) {
  const f = el('form', 'inline-add'), i = input('text', { placeholder });
  f.dataset.key = key;
  i.setAttribute('aria-label', placeholder);
  f.append(i);
  f.onsubmit = (e) => { e.preventDefault(); const v = i.value.trim(); if (!v) return; focusAfterRender(key); onSubmit(v); };
  return f;
}

// Swap a name for a text box. Enter or clicking away saves, Escape cancels.
export function inlineRename(nameEl, currentName, onSave) {
  const inp = el('input', 'rename');
  inp.value = currentName;
  nameEl.replaceWith(inp); inp.focus(); inp.select();
  let over = false;
  const end = (ok) => { if (over) return; over = true; if (ok && inp.value.trim()) onSave(inp.value.trim()); else notify(); };
  inp.onkeydown = (e) => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') { e.stopPropagation(); end(false); } };
  inp.onblur = () => end(true);
}

// A thin circle that fills with what is done.
export function ring(done, total) {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), pct = total ? Math.round((done / total) * 100) : 0;
  s.setAttribute('viewBox', '0 0 36 36'); s.setAttribute('class', 'ring'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', total ? `${pct} % done` : 'no tasks');
  ['track', pct ? 'fill' : ''].filter(Boolean).forEach((cls) => {
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('class', cls); c.setAttribute('cx', 18); c.setAttribute('cy', 18); c.setAttribute('r', 15.9155);      // this radius makes the circle 100 long
    if (cls === 'fill') c.setAttribute('stroke-dasharray', `${pct} 100`);
    s.append(c);
  });
  return s;
}

// Five buttons, 1 to 5. initial is the one lit at the start.
export function seg(initial, onPick) {
  const wrap = el('div', 'seg');
  for (let n = 1; n <= 5; n++) {
    const b = button(String(n), () => { wrap.querySelectorAll('button').forEach((x) => x.classList.remove('on')); b.classList.add('on'); onPick(n); }, n === initial ? 'on' : '');
    wrap.append(b);
  }
  return wrap;
}
