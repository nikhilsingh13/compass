// Export (download a JSON backup) and Import (add what is missing from a backup).
import { $ } from '../ui/dom.js';
import { state, commit } from '../core/state.js';
import { todayStr } from '../core/dates.js';
import { cleanRule } from '../core/repeat.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const inRange = (v, lo, hi) => (Number.isFinite(Number(v)) && v !== null && v !== '' && Number(v) >= lo && Number(v) <= hi ? Number(v) : null);

function exportBackup() {
  const { tasks, directions, goals, days } = state;
  const blob = new Blob([JSON.stringify({ app: 'compass', version: 3, tasks, directions, goals, days }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `compass-backup-${todayStr()}.json`;
  a.click(); URL.revokeObjectURL(a.href);
}

// Only adds things that are not here yet (matched by id), and cleans every value on the way in.
async function importBackup(file) {
  const data = JSON.parse(await file.text());
  if (!Array.isArray(data.tasks)) throw new Error('not a Compass backup');
  const have = new Set(state.tasks.map((t) => t.id));
  const fresh = data.tasks.filter((t) => t && t.id && typeof t.title === 'string' && !have.has(t.id));
  if (!confirm(`Add ${fresh.length} new task(s) from this backup? Existing tasks stay.`)) return;
  Object.entries(data.days || {}).forEach(([date, v]) => {
    if (DATE.test(date) && !state.days[date] && v && typeof v === 'object') {
      state.days[date] = { sleep: inRange(v.sleep, 0, 24), quality: inRange(v.quality, 1, 5), mood: inRange(v.mood, 1, 5) };
    }
  });
  const haveD = new Set(state.directions.map((d) => d.id)), haveG = new Set(state.goals.map((g) => g.id));
  (data.directions || []).forEach((d) => { if (d && d.id && d.name && !haveD.has(d.id)) state.directions.push({ id: String(d.id), name: String(d.name) }); });
  (data.goals || []).forEach((g) => { if (g && g.id && g.name && !haveG.has(g.id)) state.goals.push({ id: String(g.id), name: String(g.name), directionId: g.directionId ? String(g.directionId) : null }); });
  state.tasks.push(...fresh.map((t) => ({
    id: String(t.id), goalId: t.goalId ? String(t.goalId) : null, title: t.title, notes: String(t.notes || ''),
    due: DATE.test(t.due) ? t.due : null, done: !!t.done, completedAt: t.done && t.completedAt ? String(t.completedAt) : null,
    starred: !!t.starred, repeat: cleanRule(t.repeat), created: typeof t.created === 'string' && t.created ? t.created : new Date().toISOString(),
  })));
  commit();
}

export function initBackup() {
  $('btn-export').onclick = exportBackup;
  $('btn-import').onclick = () => $('file-import').click();
  $('file-import').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { await importBackup(f); } catch (err) { alert('Could not read that file: ' + err.message); }
  };
}
