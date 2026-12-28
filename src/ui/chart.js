// A quiet line through the days, with a dot on the last one. values may hold null for days without a number: the line goes on to the next.
const NS = 'http://www.w3.org/2000/svg';
export function line(values, label) {
  const svg = document.createElementNS(NS, 'svg'), known = values.map((v, i) => [i, v]).filter(([, v]) => v != null), all = known.map(([, v]) => v), lo = Math.min(...all), hi = Math.max(...all), last = values.length - 1 || 1;
  const at = ([i, v]) => `${(1.5 + i / last * 97).toFixed(2)} ${(hi === lo ? 20 : 36 - (v - lo) / (hi - lo) * 32).toFixed(1)}`;
  const draw = (d, cls) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', cls); svg.append(p); };
  svg.setAttribute('viewBox', '0 0 100 40'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'line'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label);
  if (known.length) { draw('M' + known.map(at).join('L'), 'way'); draw(`M${at(known.at(-1))}h0`, 'dot'); }
  return { svg, lo, hi };
}
