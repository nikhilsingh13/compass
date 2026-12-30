// A field for a time, 24 hours on every device (the browser's own one follows the language: AM and PM).
// Pressing it opens two wheels to slide, hours and minutes. With a keyboard you can also just type: 9, 930, 9:30 and 0930 all work, in the field and at the wheels.
import { el, button } from './dom.js';

const ROW = 44, STEP = 5, pad = (n) => String(n).padStart(2, '0'), touch = () => matchMedia('(pointer: coarse)').matches;
const parse = (v) => { const m = /^(\d{1,2})(?:[:. ]?(\d{2}))?$/.exec(v); return m && m[1] < 24 && (m[2] || 0) < 60 ? `${m[1].padStart(2, '0')}:${m[2] || '00'}` : null; };
let dlg = null;

// One wheel. read() gives the number in the middle, go() turns to a number (one that is not on it gets its own place).
function wheel(label, numbers, value) {
  const box = el('div', 'wheel'), at = () => Math.max(0, Math.min(numbers.length - 1, Math.round(box.scrollTop / ROW))), to = (n, smooth) => box.scrollTo({ top: n * ROW, behavior: smooth ? 'smooth' : 'instant' });
  const tell = () => { box.setAttribute('aria-valuenow', numbers[at()]); box.setAttribute('aria-valuetext', pad(numbers[at()])); [...box.children].forEach((c, n) => c.classList.toggle('on', n === at())); };
  const fill = () => box.replaceChildren(...numbers.map((n, nr) => { const row = el('div', null, pad(n)); row.onclick = () => to(nr, true); return row; }));
  const go = (v) => { if (!numbers.includes(v)) { numbers = [...numbers, v].sort((a, b) => a - b); fill(); } to(numbers.indexOf(v)); tell(); };
  fill(); box.tabIndex = 0; box.setAttribute('role', 'spinbutton'); box.setAttribute('aria-label', label);
  box.onscroll = tell;
  box.onkeydown = (e) => { const n = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (n) { e.preventDefault(); to(at() + n); } };
  return { box, read: () => numbers[at()], go, start: () => go(value) };
}

function slide(i) {
  if (!dlg) { dlg = el('dialog', 'calm'); dlg.id = 'clock'; document.body.append(dlg); dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); }; }
  const [h, m] = (parse(i.value) || `${pad(new Date().getHours())}:00`).split(':').map(Number);
  const hours = wheel('Hour', Array.from({ length: 24 }, (_, n) => n), h), minutes = wheel('Minute', Array.from({ length: 60 / STEP }, (_, n) => n * STEP), m);
  const set = (v) => { dlg.close(); if (v === i.value) return; i.value = v; i.dispatchEvent(new Event('change', { bubbles: true })); };
  const done = () => set(`${pad(hours.read())}:${pad(minutes.read())}`);
  let typed = '', last = 0;
  dlg.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); return done(); }
    if (!/^\d$/.test(e.key)) return;
    typed = Date.now() - last > 1500 || typed.length > 3 ? e.key : typed + e.key; last = Date.now();
    const v = typed.length < 4 ? typed.length < 3 && parse(typed) : parse(typed);      // 0930: the hour first, then the minutes
    if (v) { hours.go(Number(v.slice(0, 2))); if (typed.length > 3) minutes.go(Number(v.slice(3))); }
  };
  const both = el('div', 'wheels'), foot = el('div', 'qfoot');
  both.append(hours.box, el('b', null, ':'), minutes.box);
  if (!i.required && i.value) foot.append(button('No time', () => set(''), 'quiet'));
  foot.append(button('Cancel', () => dlg.close(), 'quiet'), button('Set', done, 'primary'));
  dlg.setAttribute('aria-label', i.getAttribute('aria-label') || i.labels?.[0]?.textContent.trim() || 'Time');
  dlg.replaceChildren(both, foot); dlg.showModal(); hours.start(); minutes.start(); hours.box.focus({ preventScroll: true });
}

export function clockBox(i) {
  Object.assign(i, { type: 'text', inputMode: 'numeric', maxLength: 5, autocomplete: 'off', placeholder: '--:--' });
  let before = '';
  i.addEventListener('pointerdown', () => { i.readOnly = touch(); });      // no keyboard on a touch screen
  i.addEventListener('click', () => slide(i));
  i.addEventListener('focus', () => { before = i.value; if (!touch()) i.select(); });
  i.addEventListener('input', () => { if (/^\d{4}$/.test(i.value)) i.value = `${i.value.slice(0, 2)}:${i.value.slice(2)}`; });
  i.addEventListener('change', () => { const v = i.value.trim(); i.value = v ? parse(v) || before : ''; before = i.value; }, true);      // before anybody else hears of the change; what is no time goes back to what it was
  return i;
}
