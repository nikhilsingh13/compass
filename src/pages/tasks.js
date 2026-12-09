// All tasks: filter, search and page through everything.
import { el, note, input } from '../ui/dom.js';
import { addForm } from '../ui/widgets.js';
import { pager, row, starFirst } from '../ui/lists.js';
import { state } from '../core/state.js';
import { addTask } from '../core/model.js';

const FILTERS = [['open', 'Open'], ['unscheduled', 'Unscheduled'], ['done', 'Done'], ['all', 'Everything']];
const matches = { all: () => true, open: (t) => !t.done, done: (t) => t.done, unscheduled: (t) => !t.done && !t.due };
let filter = 'open', query = '';       // remembered while the app is open

export function render(root) {
  root.append(el('h2', 'page-title', 'All tasks'), addForm('all-add', 'Add a task, press Enter', (v) => addTask(v)));
  const select = el('select'), search = input('text', { className: 'search', placeholder: 'Search', value: query }), list = el('div'), controls = el('div', 'controls');
  FILTERS.forEach(([value, label]) => select.append(new Option(label, value)));
  select.value = filter;
  search.setAttribute('aria-label', 'Search tasks');
  controls.append(select, search);

  function fill() {
    const needle = query.toLowerCase();
    const found = state.tasks.filter((t) => matches[filter](t) && t.title.toLowerCase().includes(needle))
      .sort((a, b) => starFirst(a, b) || (a.due || '9999').localeCompare(b.due || '9999'));
    list.replaceChildren(note(`${found.length} task(s)`), pager(found, 10, (t) => row(t, true)));
  }
  select.onchange = () => { filter = select.value; fill(); };
  search.oninput = () => { query = search.value; fill(); };
  root.append(controls, list);
  fill();
}
