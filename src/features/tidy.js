// "Find repeats": the open tasks you have more than once, with a choice for each. Nothing is removed before you press, and it can be undone while the window is open.
import { el, button, note } from '../ui/dom.js';
import { activeTasks } from '../core/archive.js';
import { goalPath } from '../ui/lists.js';
import { mergeTasks } from '../core/model.js';
import { shortDate } from '../core/dates.js';
import { doubles, lookAlikes } from '../core/doubles.js';
import { readJSON, writeJSON } from '../core/storage.js';
import { exportBackup } from './backup.js';

const KEY = 'compass.leave', STEP = 15;                // KEY: the groups you chose to leave, on this device
let dlg = null, undo = [], shown = STEP, said = '', alikeToo = false;

const open = () => activeTasks().filter((t) => !t.done);      // finished tasks are your history: nothing to tidy there
const left = () => new Set(readJSON(KEY, []));
const facts = (t) => [t.done && 'finished', t.due && shortDate(t.due), goalPath(t), t.repeat && 'repeats', t.starred && '★', t.notes && 'has notes'].filter(Boolean).join(' · ') || 'no date, no goal';
export const doublesLeft = () => { const l = left(); return doubles(open()).filter((g) => !l.has(g.key)); };
const copies = (groups) => groups.reduce((n, g) => n + g.tasks.length - 1, 0);

function merge(lists, text) { undo.push({ text, back: mergeTasks(lists.map((l) => l.map((t) => t.id))) }); said = text; draw(); }
function leave(key) { writeJSON(KEY, [...left(), key]); said = ''; draw(); }

function card(g, exact) {
  const box = el('div', 'dbl'), acts = el('div', 'actions');
  if (exact) {
    box.append(el('b', null, g.tasks[0].title), el('small', null, ` ${g.tasks.length} times`));
    if (g.differ.length) box.append(note(`Different ${g.differ.join(' and ')}: maybe you need them all.`));
    [...new Set(g.tasks.map(facts))].slice(0, 5).forEach((f) => box.append(el('div', 'k', f)));
    acts.append(button('Keep one', () => merge([g.tasks], `Kept one “${g.tasks[0].title}”.`)));
  } else {
    g.tasks.forEach((t) => {
      const line = el('div', 'alike'), words = el('span');
      words.append(el('b', null, t.title), el('div', 'k', facts(t)));
      line.append(words, button('Keep this', () => merge([[t, ...g.tasks.filter((x) => x !== t)]], `Kept “${t.title}”.`))); box.append(line);
    });
  }
  acts.append(button('Leave them', () => leave(g.key), 'quiet')); box.append(acts);
  return box;
}

function draw() {
  const l = left(), groups = doublesLeft(), sure = groups.filter((g) => !g.differ.length), alike = alikeToo ? lookAlikes(open()).filter((g) => !l.has(g.key)) : [];
  const head = el('div', 'qhead'), body = el('div', 'dbls'), at = dlg.querySelector('.dbls')?.scrollTop || 0, x = button('✕', () => dlg.close(), 'icon qclose');
  x.title = 'Close'; x.setAttribute('aria-label', 'Close'); head.append(el('span', null, 'Repeated tasks'), x);
  if (undo.length) { const u = el('div', 'undo'); u.append(el('span', null, said || undo.at(-1).text), button('Undo', () => { undo.pop().back(); said = 'Put back.'; draw(); })); body.append(u); }
  else if (said) body.append(note(said));
  if (groups.length) {
    const top = el('div', 'actions');
    body.append(note(`${copies(groups)} extra ${copies(groups) === 1 ? 'copy' : 'copies'} of ${groups.length} task(s). The one you keep takes over the date, goal, star and notes of the others.`));
    top.append(button('Save a backup first', exportBackup));
    if (sure.length > 1) top.append(button(`Keep one of each (${sure.length})`, () => {
      if (confirm(`Remove ${copies(sure)} extra copies and keep one of each? Tasks with different dates or goals are left alone. You can undo this while the window is open.`)) merge(sure.map((g) => g.tasks), `Removed ${copies(sure)} copies.`);
    }));
    body.append(top); groups.slice(0, shown).forEach((g) => body.append(card(g, true)));
    if (groups.length > shown) body.append(button(`Show ${Math.min(STEP, groups.length - shown)} more`, () => { shown += STEP; draw(); }));
  } else body.append(note('No open task is there twice.'));
  if (!alikeToo) body.append(button('Also look for similar names', () => { alikeToo = true; draw(); }, 'quiet'));
  else {
    body.append(el('h3', null, 'These only look alike'));
    if (alike.length) alike.slice(0, 30).forEach((g) => body.append(card(g, false))); else body.append(note('Nothing similar found.'));
    if (alike.length > 30) body.append(note(`And ${alike.length - 30} more, when these are done.`));
  }
  dlg.replaceChildren(head, body); body.scrollTop = at;
}

export function openTidy() {
  if (!dlg) {
    dlg = el('dialog', 'calm'); dlg.id = 'tidy'; dlg.setAttribute('aria-label', 'Repeated tasks'); document.body.append(dlg);
    dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
  }
  undo = []; said = ''; shown = STEP; alikeToo = false;
  draw(); dlg.showModal();
}
