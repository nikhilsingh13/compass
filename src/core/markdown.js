// Markdown to page elements: headings, lists, checkboxes, quotes, code, bold, italic, strike, links. Built from text only (never HTML), so nothing you paste can run.
import { el } from '../ui/dom.js';

const INLINE = /`([^`\n]+)`|\*\*(.+?)\*\*|~~(.+?)~~|(?<![\w*])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?!\w)|(?<!\w)_([^\s_](?:[^_\n]*[^\s_])?)_(?!\w)|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)|(https?:\/\/[^\s<>]*[^\s<>.,;:!?)\]'"])/;

function inline(parent, text) {
  let rest = text, m;
  while ((m = INLINE.exec(rest))) {
    parent.append(rest.slice(0, m.index));
    const [all, code, bold, strike, star, under, label, target, bare] = m;
    if (code) parent.append(el('code', null, code));
    else if (target || bare) {
      const a = el('a', null, bare); a.href = target || bare; a.target = '_blank'; a.rel = 'noopener noreferrer';
      if (label) a.textContent = label;
      parent.append(a);
    } else parent.append(inline(el(bold ? 'strong' : strike ? 's' : 'em'), bold || strike || star || under));
    rest = rest.slice(m.index + all.length);
  }
  parent.append(rest);
  return parent;
}

const ITEM = /^(\s*)(?:([-*+])|(\d{1,9})[.)])\s+(.*)$/, FENCE = /^\s*```/, HEAD = /^(#{1,6})\s+(\S.*)$/, RULE = /^\s*([-*_])(?:\s*\1){2,}\s*$/, QUOTE = /^\s*>\s?/;
const starts = (l) => !l.trim() || ITEM.test(l) || FENCE.test(l) || HEAD.test(l) || RULE.test(l) || QUOTE.test(l);

function list(lines, i, parent, onTick) {
  const stack = [];                                        // open lists, outermost first: { indent, node }
  for (; i < lines.length; i++) {
    const m = ITEM.exec(lines[i]);
    if (!m || RULE.test(lines[i])) break;
    const indent = m[1].replace(/\t/g, '    ').length, li = el('li'), box = /^\[([ xX])\]\s+(.*)$/.exec(m[4]);
    while (stack.length > 1 && indent < stack.at(-1).indent) stack.pop();
    if (!stack.length || indent > stack.at(-1).indent + 1) {
      const node = el(m[2] ? 'ul' : 'ol'), last = stack.length && stack.at(-1).node.lastElementChild;
      if (m[3]) node.start = Number(m[3]);
      (last || parent).append(node); stack.push({ indent, node });
    }
    if (box) { const c = el('input'); c.type = 'checkbox'; c.disabled = !onTick; c.checked = box[1] !== ' '; const line = i; if (onTick) c.onchange = () => onTick(line, c.checked); c.setAttribute('aria-label', c.checked ? 'done' : 'open'); li.className = 'check'; li.append(c, ' '); }
    stack.at(-1).node.append(inline(li, box ? box[2] : m[4]));
  }
  return i;
}

// onTick(line, on): given, the boxes can be ticked; without it they only show.
export function markdown(text, onTick) {
  const out = el('div', 'md'), lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  for (let i = 0; i < lines.length;) {
    const l = lines[i], h = HEAD.exec(l);
    if (!l.trim()) i++;
    else if (FENCE.test(l)) { const code = []; for (i++; i < lines.length && !FENCE.test(lines[i]); i++) code.push(lines[i]); i++; const pre = el('pre'); pre.append(el('code', null, code.join('\n'))); out.append(pre); }
    else if (h) { out.append(inline(el('h' + Math.min(6, h[1].length + 2)), h[2].trimEnd().replace(/\s#+$/, ''))); i++; }          // the page has its own h2
    else if (RULE.test(l)) { out.append(el('hr')); i++; }
    else if (QUOTE.test(l)) { const q = []; for (; i < lines.length && QUOTE.test(lines[i]); i++) q.push(lines[i].replace(QUOTE, '')); const b = el('blockquote'); inline(b, q.join('\n')); out.append(b); }
    else if (ITEM.test(l)) i = list(lines, i, out, onTick);
    else { const p = [l]; for (i++; i < lines.length && !starts(lines[i]); i++) p.push(lines[i]); out.append(inline(el('p'), p.join('\n'))); }
  }
  return out;
}

// The same text with the box on one line ticked or open, or with every box open again.
const BOX = /^(\s*(?:[-*+]|\d{1,9}[.)])\s+\[)[ xX](\]\s)/;
export const tick = (text, line, on) => String(text || '').replace(/\r\n?/g, '\n').split('\n').map((l, i) => (i === line ? l.replace(BOX, `$1${on ? 'x' : ' '}$2`) : l)).join('\n');
export const untick = (text) => String(text || '').split('\n').map((l) => l.replace(BOX, '$1 $2')).join('\n');

// The words without the marks: for titles, and for the model.
export const plain = (text) => String(text || '').split('\n').filter((l) => !FENCE.test(l) && !RULE.test(l))
  .map((l) => l.replace(/^\s*(?:#{1,6}\s+|>\s?)/, '').replace(/^\s*(?:[-*+]|\d{1,9}[.)])\s+(?:\[[ xX]\]\s+)?/, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|~~|`/g, '').replace(/(?<![\w*])\*(\S[^*]*)\*(?!\w)/g, '$1').trim()).filter(Boolean).join('\n');
