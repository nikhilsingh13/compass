// The journal: what you wrote and how you felt, as a tree by topic or by day on the left, and the entry you press on the right.
// Nothing is open until you press it. On a phone the entries are small cards, and an open one takes the page until you go back.
// A feeling without words is only a small face on its day, never an entry of its own.
import { el, note, button, input, icon } from '../ui/dom.js';
import { state } from '../core/state.js';
import { updateEntry, deleteEntry } from '../core/model.js';
import { refresh, onNavigate } from '../core/router.js';
import { FEELINGS, topicsOf, cleanTopics } from '../core/brief.js';
import { markdown, plain } from '../core/markdown.js';
import { writeEntry } from '../features/quick-add.js';
import { taskFinder } from '../features/task-finder.js';
import { helper } from '../connectors/helper.js';

export const wide = true;

const FEW = 6, UNSORTED = 'Not sorted yet';
let mode = 'topic', selected = null, wasAt = 0;          // selected: the open entry, until you leave the page; wasAt: how far the list was scrolled
const shut = new Set(), full = new Set();
const onPhone = () => matchMedia('(max-width: 800px)').matches;
function open(id) {
  const page = document.getElementById('view-journal');
  if (id && !selected) wasAt = page.scrollTop;
  selected = id; refresh();
  if (onPhone()) page.scrollTop = id ? 0 : wasAt;
}
onNavigate((name) => { if (name !== 'journal') selected = null; });
const flip = (set, key) => { set.has(key) ? set.delete(key) : set.add(key); refresh(); };

const day = (e, options) => new Date(e.date + 'T12:00').toLocaleDateString(undefined, options);
const dayName = (e) => day(e, { weekday: 'long', day: 'numeric', month: 'long' }) + (e.date.slice(0, 4) === String(new Date().getFullYear()) ? '' : ' ' + e.date.slice(0, 4));
const clock = (e) => (e.id.startsWith('day-') ? '' : new Date(e.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }));     // copied-in moods have no real time
const preview = (e) => plain(e.note).split('\n').slice(1).join(' ').slice(0, 160);
const title = (e) => { const t = plain(e.note).split('\n')[0] || '…'; return t.length > 70 ? t.slice(0, 68) + '…' : t; };

function branches(entries) {
  const map = new Map(), put = (key, e) => { if (!map.has(key)) map.set(key, []); map.get(key).push(e); };
  if (mode === 'day') { entries.forEach((e) => put(dayName(e), e)); return [...map]; }
  entries.filter((e) => e.note).forEach((e) => { const t = topicsOf(e); (t.length ? t : [UNSORTED]).forEach((k) => put(k, e)); });
  return [...map].sort(([a, x], [b, y]) => (a === UNSORTED) - (b === UNSORTED) || y.length - x.length || a.localeCompare(b));
}

// How the day felt, in order, as one row of small faces. Pressing one offers to remove it.
function faces(list) {
  const box = el('div', 'faces');
  list.filter((e) => e.mood).reverse().forEach((e) => {
    const said = `${FEELINGS[e.mood - 1]} ${clock(e)}`.trim();
    const b = button('', () => {
      if (!confirm(e.note ? `Remove the feeling "${said}"? The words stay.` : `Remove "${said}"?`)) return;
      if (e.note) updateEntry(e.id, { mood: null }); else deleteEntry(e.id);
    });
    b.title = said; b.setAttribute('aria-label', said); b.append(icon('feel' + e.mood)); box.append(b);
  });
  return box;
}

function tree(entries, current) {
  const box = el('div', 'jtree');
  branches(entries).forEach(([name, all]) => {
    const list = all.filter((e) => e.note), key = mode + name, isOpen = !shut.has(key), head = button('', () => flip(shut, key), 'branch'), ul = el('ul');
    head.setAttribute('aria-expanded', String(isOpen)); head.append(el('span', null, name), el('small', null, list.length ? String(list.length) : ''));
    box.append(head);
    if (!isOpen) return;
    if (mode === 'day' && all.some((e) => e.mood)) box.append(faces(all));
    if (!list.length) return;
    (full.has(key) ? list : list.slice(0, FEW)).forEach((e) => {
      const li = el('li'), b = button('', () => open(e === current ? null : e.id), 'leaf'), more = preview(e);
      b.append(el('span', null, title(e)), el('small', null, mode === 'day' ? clock(e) : day(e, { day: 'numeric', month: 'short' })));
      if (more) b.append(el('span', 'preview', more));
      if (e === current) b.setAttribute('aria-current', 'true');
      li.append(b); ul.append(li);
    });
    if (list.length > FEW) { const li = el('li'); li.append(button(full.has(key) ? 'Fewer' : `${list.length - FEW} more`, () => flip(full, key), 'leaf more')); ul.append(li); }
    box.append(ul);
  });
  return box;
}

function reader(e) {
  const box = el('article', 'reader card'), actions = el('div', 'actions');
  box.append(button('‹ All entries', () => open(null), 'back'), el('p', 'k', [dayName(e), clock(e), FEELINGS[e.mood - 1], e.battery != null && `Body Battery ${e.battery}`].filter(Boolean).join(' · ')), markdown(e.note));
  const topics = input('text', { value: topicsOf(e).join(', '), placeholder: e.topics == null && helper.model ? 'Being sorted…' : 'Topics, with commas', maxLength: 120 }), label = el('label', 'topics k', 'Topics ');
  topics.onchange = () => updateEntry(e.id, { topics: cleanTopics(topics.value.split(',')).join(', ') });
  topics.onkeydown = (k) => { if (k.key === 'Enter') topics.blur(); };
  label.append(topics);
  actions.append(button('Edit', () => { if (onPhone()) open(null); writeEntry(e); }), button('Delete', () => { if (confirm('Delete this entry?')) deleteEntry(e.id); }));
  box.append(label, actions);
  if (e.mood == null) box.append(taskFinder(e));         // a few words about a feeling hold no tasks
  return box;
}

export function render(root) {
  const entries = state.journal.slice().sort((a, b) => b.at.localeCompare(a.at)), head = el('div', 'controls'), modes = el('div', 'seg views');
  root.append(el('h2', 'page-title', 'Journal'));
  [['topic', 'By topic'], ['day', 'By day']].forEach(([k, label]) => { const b = button(label, () => { mode = k; refresh(); }, k === mode ? 'on' : ''); b.dataset.view = k; b.setAttribute('aria-pressed', String(k === mode)); modes.append(b); });
  head.append(modes, button('Write', () => writeEntry()));
  root.append(head);
  if (!entries.length) { root.append(note('Nothing here yet. Write what is on your mind, or answer "How do you feel?".')); return; }
  const written = entries.filter((e) => e.note), current = written.find((e) => e.id === selected), both = el('div', 'journal'), t = tree(entries, current);
  both.append(t.childElementCount ? t : note('No words yet, only feelings. They are under By day.'));
  if (current) both.append(reader(current));
  root.classList.toggle('reading', !!current);
  root.append(both);
}
