// Finds tasks you have more than once. Only looks and suggests; removing is mergeTasks in model.js.
// Same name: capitals, extra spaces and a closing dot do not count. Finished tasks only count as doubles on the same day, so your history stays.
export const nameKey = (title) => { const s = String(title).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim(); return s.replace(/[.!…]+$/, '').trim() || s; };

const different = (list, field) => new Set(list.map((t) => t[field]).filter(Boolean)).size > 1;
const worth = (t) => (t.repeat ? 16 : 0) + (t.due ? 8 : 0) + (t.at ? 8 : 0) + (t.goalId ? 4 : 0) + (t.notes ? 2 : 0) + (t.starred ? 1 : 0);
const best = (list) => list.slice().sort((a, b) => worth(b) - worth(a) || String(a.created || '').localeCompare(String(b.created || '')));

// [{ key, tasks (the one to keep first), differ: ['dates', 'goals', 'repeats'] }]. With something in differ, both may be meant.
export function doubles(tasks) {
  const map = new Map();
  tasks.forEach((t) => {
    if (t.done && !t.due) return;
    const key = (t.done ? 'done ' + t.due : 'open') + '|' + nameKey(t.title);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(t);
  });
  return [...map].filter(([, l]) => l.length > 1).map(([key, l]) => ({ key, tasks: best(l), differ: [['due', 'dates'], ['goalId', 'goals'], ['repeat', 'repeats']].filter(([f]) => different(l, f)).map(([, name]) => name) }))
    .sort((a, b) => b.tasks.length - a.tasks.length);
}

// What the kept task takes over from the others: everything it does not have itself.
export function combined([keep, ...rest]) {
  const all = [keep, ...rest], first = (field) => all.map((t) => t[field]).find(Boolean) || null, ranks = all.map((t) => t.rank).filter((r) => r != null);
  const out = { due: first('due'), goalId: first('goalId'), repeat: first('repeat'), starred: all.some((t) => t.starred), notes: [...new Set(all.map((t) => String(t.notes || '').trim()).filter(Boolean))].join('\n') };
  const block = all.find((t) => t.at && t.due === out.due) || (keep.due ? null : all.find((t) => t.at));      // a time only means something on its own day
  if (block) Object.assign(out, { due: block.due, at: block.at, minutes: block.minutes, remind: block.remind });
  if (ranks.length) out.rank = Math.min(...ranks);
  return out;
}

// ---------- names that only look alike ----------
const FILLER = new Set('a an the to for of in on at and my our some buy get order'.split(' '));
const digits = (s) => (s.match(/\d+/g) || []).join(' ');
function oneLetterApart(a, b) {
  if (a.length > b.length) [a, b] = [b, a];
  if (a.length < 6 || b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.length === b.length ? a.slice(i + 1) === b.slice(i + 1) : a.slice(i) === b.slice(i + 1);
}
function alike(a, b) {
  if (a.digits !== b.digits) return false;                       // "Chapter 1" and "Chapter 2" are two things
  if (oneLetterApart(a.name, b.name)) return true;
  const small = Math.min(a.words.size, b.words.size), big = Math.max(a.words.size, b.words.size);
  if (!small || small / big < 0.75) return false;
  let same = 0;
  a.words.forEach((w) => { if (b.words.has(w)) same++; });
  return same === big || (small >= 3 && same / (small + big - same) >= 0.75);
}
export function lookAlikes(tasks) {
  const seen = new Set(), items = [], used = new Set(), out = [];
  tasks.filter((t) => !t.done).forEach((t) => {
    const name = nameKey(t.title);
    if (seen.has(name)) return;
    seen.add(name); items.push({ t, name, digits: digits(name), words: new Set((name.match(/[\p{L}\p{N}]+/gu) || []).filter((w) => !FILLER.has(w))) });
  });
  items.forEach((a, i) => {
    if (used.has(i)) return;
    const group = [a];
    for (let j = i + 1; j < items.length; j++) if (!used.has(j) && alike(a, items[j])) { group.push(items[j]); used.add(j); }
    if (group.length > 1) out.push({ key: 'alike|' + group.map((x) => x.name).sort().join('|'), tasks: group.map((x) => x.t) });
  });
  return out;
}
