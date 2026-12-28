// The Today page: the time and date, one task at a time (with arrows through all the others), a verse, and the rest of today.
import { el, button, iconBtn, icon } from '../ui/dom.js';
import { row, dateButton, goalPath } from '../ui/lists.js';
import { openEdit } from '../ui/edit-dialog.js';
import { state } from '../core/state.js';
import { activeTasks } from '../core/archive.js';
import { makeFirst, markDone, lastEntry, addEntry, deleteEntry } from '../core/model.js';
import { settings, saveSettings } from '../core/settings.js';
import { readJSON, writeJSON } from '../core/storage.js';
import { verseOf, verseNote, VERSE_TOPIC } from '../core/verses.js';
import { todayStr, ymd } from '../core/dates.js';
import { todayOrder, browseOrder, dayFacts, usualMinutes } from '../core/brief.js';
import { isRunning, blockText } from '../core/blocks.js';
import { currentPage, refresh } from '../core/router.js';
import { metricFrom } from '../connectors/index.js';
import { advice, onHelperChange } from '../connectors/helper.js';
import { onWeatherChange } from '../connectors/weather.js';
import { placeLine } from '../features/conditions.js';
import { setBar, small } from '../features/sidebars.js';
import { focusOn, stopFocus, focusStatus, onFocusChange } from '../features/focus/timer.js';

const SHOWN = 3, FOLDED = 'compass.today.then';
let showAll = false;
let looking = null, first = null;      // the task the arrows brought up (null: the one that is due now), and today's first task when they did

const pickOwn = ({ mood, note }) => ({ mood, note: note && note.slice(0, 200) });
function facts(today) {
  const v = (metric) => metricFrom(today, metric)?.v ?? null;
  return dayFacts({ hours: v('sleep.hours'), score: v('sleep.score'), battery: v('body.battery'), quality: v('sleep.quality'), ...pickOwn(lastEntry(today) || {}) });
}

const clockNow = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const running = () => activeTasks().find((t) => isRunning(t, todayStr(), clockNow()))?.id;      // the block you are in comes first, until it ends
// Every open task in the order of the arrows, and the one to show.
function where() {
  const today = todayStr(), tasks = activeTasks(), due = todayOrder(tasks, today, clockNow()), all = browseOrder(tasks, today, clockNow()), f = focusStatus();
  if (first !== (due[0] || {}).id) { first = (due[0] || {}).id; looking = null; }     // your plan changed: back to the top
  const focused = (f.focusing || f.paused) && all.find((t) => t.id === f.task);
  return { today, due, all, f, focused, t: all.find((t) => t.id === looking) || focused || all[0] };
}
function step(n) {
  const { all, t } = where();
  if (all.length < 2) return;
  looking = all[(all.indexOf(t) + n + all.length) % all.length].id;
  redrawOne();
}

function whenLabel(t, today, due) {
  const day = (d) => new Date(d + 'T12:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }), soon = new Date();
  soon.setDate(soon.getDate() + 1);
  if (t.due === today) return t.at ? `Today, ${blockText(t)}` : 'Today';
  if (t.due && t.due < today) return `Overdue since ${day(t.due)}`;
  const label = !t.due ? 'No date yet' : (t.due === ymd(soon) ? 'Planned for tomorrow' : `Planned for ${day(t.due)}`) + (t.at ? `, ${blockText(t)}` : '');
  return due.length ? label : `Nothing left for today · ${label}`;
}

function oneThing() {
  const { today, due, all, f, focused, t } = where(), box = el('section', 'one');
  box.id = 'one';
  if (!t) {
    const any = activeTasks().some((x) => x.done && x.due === today);
    box.append(el('p', 'title', any ? 'Today is done.' : 'Nothing planned yet.'), el('p', 'say', any ? 'Rest, or add what comes next with the + in the corner.' : 'Add something with the + in the corner.'));
    return box;
  }
  const current = focused === t, usual = usualMinutes(t.id, state.sessions), actions = el('div', 'actions');
  const top = el('p', 'k'), title = button(t.title, () => openEdit(t.id), 'title'), path = goalPath(t);
  top.append(current ? `${f.focusing ? 'Focusing' : 'Paused'} · ${f.minutes} min` : dateButton(t, whenLabel(t, today, due), 'd'));
  if (path) top.append(el('span', 'where', path));        // comes up when you point at the task
  title.title = 'Open this task';
  box.append(top, title);
  if (current) {
    if (f.paused) actions.append(button('Resume', () => focusOn(t.id), 'primary'));
    actions.append(button('Stop', stopFocus, f.focusing ? 'primary' : ''), button('Done', () => { stopFocus(); markDone(t, true); }));
  } else {
    const say = el('div', 'say'), begin = button('Begin', null, 'primary');
    const start = (minutes) => { looking = null; focusOn(t.id, minutes); if (!small()) setBar('left', true); };       // on a phone the closed row already shows the time
    begin.onclick = () => start();
    if (settings.now.ai) {
      setTimeout(async () => {                             // a short wait, so tasks you only pass by are not asked about
        if (!box.isConnected) return;
        const others = due.filter((x) => x !== t), a = await advice([t, ...others].slice(0, 6).map((x) => x.title), facts(today));
        if (!a) return;                                    // null without a model
        if (a.line) say.prepend(el('p', null, a.line));
        const lighter = a.pick > 0 && others[a.pick - 1];
        if (lighter) {
          const other = el('p', 'k', `Too much today? Lighter: ${lighter.title} `);
          other.append(button('Do this first', () => makeFirst(lighter)));
          say.append(other);
        }
        if (a.minutes) { begin.title = `Focus for ${a.minutes} minutes`; begin.onclick = () => start(a.minutes); }
      }, 250);
    }
    if (usual) say.append(el('p', 'k', `Usually about ${usual} min.`));
    box.append(say);
    actions.append(begin, button('Done', () => markDone(t, true)));
    if (all.length > 1) actions.append(button('Not now', () => { if (t === due[0] && due.length > 1 && t.id !== running()) makeFirst(due[1]); else step(1); }));
  }
  if (all.length > 1) {
    const arrows = el('span', 'arrows'), arrow = (name, title, n) => { const b = iconBtn('', title, () => { step(n); document.querySelector(`#one [title="${title}"]`).focus(); }); b.append(icon(name)); return b; };
    arrows.append(arrow('left', 'Previous task', -1), arrow('right', 'Next task', 1));
    actions.append(arrows);
  }
  box.append(actions);
  return box;
}

// The verse of the day. The bookmark puts it in your journal; pressing it again takes it out, unless you wrote something with it.
function verse() {
  const v = verseOf(todayStr()), hindi = settings.now.hindi, box = el('section', 'verse'), foot = el('p', 'k');
  const kept = state.journal.find((e) => e.note?.startsWith(v.sanskrit)), own = kept && ![true, false].some((h) => kept.note === verseNote(v, h));
  const sa = el('p', 'sa', v.sanskrit), means = el('p', 'means', hindi ? v.hindi : v.english);
  sa.lang = 'sa'; means.lang = hindi ? 'hi' : 'en';
  const other = button(hindi ? 'English' : 'हिन्दी', () => { settings.now.hindi = !hindi; saveSettings(); refresh(); });
  other.lang = hindi ? 'en' : 'hi'; other.title = 'Change the language of the meaning';
  const keep = iconBtn('', own ? 'In your journal, with your own words' : kept ? 'Take it out of the journal' : 'Keep it in the journal', () => (kept ? deleteEntry(kept.id) : addEntry({ note: verseNote(v, hindi), topics: VERSE_TOPIC })));
  keep.append(icon('bookmark')); keep.classList.toggle('on', !!kept); keep.disabled = !!own;
  foot.append(v.source, other, keep); box.append(sa, means, foot);
  return box;
}

function restOfToday() {
  const today = todayStr(), tasks = activeTasks(), due = todayOrder(tasks, today, clockNow());
  const box = el('section', 'rest'), done = tasks.filter((t) => t.done && t.due === today), others = due.slice(1);
  if (!others.length && !done.length) return box;
  const ul = el('ul', 'tasks');
  (showAll ? others : others.slice(0, SHOWN)).forEach((t) => {
    const li = row(t, t.due < today), up = iconBtn('↑', 'Make this the one thing', () => makeFirst(t));
    li.append(up); ul.append(li);
  });
  if (showAll || !others.length) done.forEach((t) => ul.append(row(t)));
  const part = el('details'), head = el('summary');
  head.append(el('h3', null, others.length ? 'Then' : 'Done today'), el('span', 'k', String(others.length || done.length)), icon('left'));
  part.open = !readJSON(FOLDED, small()); head.onclick = () => writeJSON(FOLDED, part.open);      // folded at first on a phone, then as you left it (the click comes before it opens or shuts)
  part.append(head, ul); box.append(part);
  const hidden = Math.max(0, others.length - SHOWN);
  if (hidden || (done.length && others.length)) {
    const label = showAll ? 'Show less' : [hidden && `${hidden} more`, done.length && `${done.length} done`].filter(Boolean).join(' · ');
    part.append(button(label, () => { showAll = !showAll; refresh(); }, 'quiet'));
  }
  return box;
}

export function render(root) {
  const low = el('div', 'low');
  low.append(restOfToday());
  root.append(placeLine(), oneThing(), ...(settings.now.verse ? [verse()] : []), low);
}

// Redraw only the parts that changed by themselves, so what you are typing is never lost.
function redrawOne() { const old = document.getElementById('one'); if (old) old.replaceWith(oneThing()); }
function redrawLine() { const old = document.querySelector('#view-today .when'); if (old) old.replaceWith(placeLine()); }
export function initNow() {
  onFocusChange(redrawOne);
  onHelperChange(redrawOne);
  onWeatherChange(redrawLine);
  document.addEventListener('keydown', (e) => {
    if (currentPage() !== 'today' || e.target.closest?.('input, textarea, select, dialog, [role=menu]') || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1);
  });
  let block = running();
  const clock = () => { redrawLine(); if (block !== running()) { block = running(); if (currentPage() === 'today') refresh(); } setTimeout(clock, 60000 - Date.now() % 60000); };     // right as the minute changes
  clock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) redrawLine(); });
  let day = todayStr();                            // left open overnight: start the new day
  setInterval(() => { if (day !== todayStr()) { day = todayStr(); if (currentPage() === 'today') refresh(); } }, 60000);
}
