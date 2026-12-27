// Building blocks for drawing the pages. Everything else builds on these few functions.
export const $ = (id) => document.getElementById(id);

export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
export function button(label, onClick, cls) {
  const b = el('button', cls, label);
  b.type = 'button';
  if (onClick) b.onclick = onClick;
  return b;
}
export function iconBtn(label, title, onClick) {
  const b = button(label, onClick, 'icon');
  b.title = title; b.setAttribute('aria-label', title);
  return b;
}
// One of the line drawings at the top of index.html.
export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), u = document.createElementNS(ns, 'use');
  s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + name); s.append(u);
  return s;
}
export const note = (text) => el('p', 'muted', text);        // a quiet line of explanation
export function input(type, props) { const i = el('input'); i.type = type; return Object.assign(i, props); }
export function field(label, control) { const f = el('div', 'field'); f.append(el('label', null, label), control); return f; }
export function checkRow(label, checked, onChange, cls = 'check big') {
  const l = el('label', cls), i = input('checkbox', { checked });
  i.onchange = () => onChange && onChange(i.checked);
  l.append(i, document.createTextNode(' ' + label));
  return l;                       // l.control is the checkbox
}
export function showBanner(msg) { const b = $('banner'); b.hidden = false; b.textContent = msg; }
