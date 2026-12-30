// Tasks: a few quiet numbers, then everything either by goal (pages/directions.js) or as one list. Searching always shows the list.
import { el, note, input, button } from '../ui/dom.js';
import { addForm } from '../ui/widgets.js';
import { pager, row, starFirst } from '../ui/lists.js';
import { state } from '../core/state.js';
import { activeTasks } from '../core/archive.js';
import { addTask, moveTask } from '../core/model.js';
import { todayStr, ymd, lastDays, shortDate } from '../core/dates.js';
import { taskCounts, finishedPerDay } from '../core/brief.js';
import { spark } from '../features/conditions.js';
import { budgetTile } from '../features/budget.js';
import { openTidy, doublesLeft } from '../features/tidy.js';
import { drawArchive } from './archive.js';
import { drawGoals, atTop } from './directions.js';

export const wide = true;

const FILTERS = [['open', 'Open'], ['unscheduled', 'Unscheduled'], ['done', 'Done'], ['all', 'Everything']];
const matches = { all: () => true, open: (t) => !t.done, done: (t) => t.done, unscheduled: (t) => !t.done && !t.due };
let filter = 'open', query = '', view = 'goals';       // remembered while the app is open

function numbers(today) {
  const box = el('div', 'tiles numbers'), { open, finished } = taskCounts(state.tasks, today, activeTasks()), planned = activeTasks().filter((t) => !t.done && t.due);
  const tile = (label, n, line, ...more) => { const t = el('div', 'tile'); t.append(el('span', 'k', label), el('div', 'wbig', n.toLocaleString('en')), el('div', 'src', line), ...more); box.append(t); };
  const late = planned.filter((t) => t.due < today).length, days = finishedPerDay(state.tasks, lastDays(14).map(ymd)), week = days.slice(-7).reduce((a, b) => a + b, 0);
  tile('Today', planned.filter((t) => t.due === today).length, late ? `${late.toLocaleString('en')} from earlier days` : 'nothing left from earlier');
  tile('Open', open, `${(open - planned.length).toLocaleString('en')} without a date`);
  box.append(budgetTile());
  tile('Finished in 7 days', week, `${finished} today`, ...(days.some(Boolean) ? [spark(days)] : []));
  return box;
}

export function render(root) {
  const today = todayStr(), body = el('div'), controls = el('div', 'controls'), select = el('select'), pick = el('div', 'seg views');
  const search = input('text', { className: 'search', placeholder: 'Search all tasks', value: query });
  const asList = () => view === 'list' || !!query.trim();
  FILTERS.forEach(([value, label]) => select.append(new Option(label, value)));
  select.value = filter; select.setAttribute('aria-label', 'Which tasks');
  search.setAttribute('aria-label', 'Search tasks');
  const modes = [['goals', 'By goal'], ['list', 'List']].map(([v, label]) => { const b = button(label, () => { view = v; query = search.value = ''; draw(); }); b.dataset.view = v; pick.append(b); return b; });

  function list() {
    const needle = query.trim().toLowerCase();
    const found = activeTasks().filter((t) => (needle ? t.title.toLowerCase().includes(needle) : matches[filter](t)))      // searching looks through everything, also what is finished
      .sort((a, b) => (needle ? a.done - b.done : 0) || starFirst(a, b) || (a.due || '9999').localeCompare(b.due || '9999'));
    const finished = found.filter((t) => t.done).length;
    body.append(note(needle ? `${(found.length - finished).toLocaleString('en')} open · ${finished.toLocaleString('en')} finished` : `${found.length} task(s)`), pager(found, 10, (t) => {
      const li = row(t, true);
      if (needle && t.done) { li.classList.add('past'); if (t.completedAt && !t.due) li.append(el('span', 'd', `done ${shortDate(ymd(new Date(t.completedAt)))}`)); }
      if (!t.done && !t.due) li.append(button('Today', () => moveTask(t, today)));
      return li;
    }));
  }
  function draw() {
    body.replaceChildren(); select.hidden = !asList() || !!query.trim();
    modes.forEach((b) => { const on = b.dataset.view === (asList() ? 'list' : 'goals'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    if (asList() || atTop()) body.append(addForm('all-add', 'Add a task, press Enter', (v) => addTask(v)));
    if (asList()) list(); else drawGoals(body);
  }
  select.onchange = () => { filter = select.value; draw(); };
  search.oninput = () => { query = search.value; draw(); };
  controls.append(pick, search, select);
  const twice = doublesLeft().length;
  root.append(el('h2', 'page-title', 'Tasks'), numbers(today), controls, body, button(twice ? `Find repeats · ${twice}` : 'Find repeats', openTidy, 'quiet tidy'), drawArchive());
  draw();
}
