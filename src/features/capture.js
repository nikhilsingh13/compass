// The box at the top: type a thought, press Enter, it becomes a task.
import { $ } from '../ui/dom.js';
import { addTask } from '../core/model.js';

export function initCapture() {
  $('capture').onsubmit = (e) => {
    e.preventDefault();
    addTask($('capture-input').value);
    $('capture-input').value = '';
  };
}
