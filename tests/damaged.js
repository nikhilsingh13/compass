// Runs inside Compass, for tests/damaged.html: puts damaged rows in the database the way a sync would.
import { db } from '/src/db/db.js';
import { registerPages, go } from '/src/core/router.js';
const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, at = d.setHours(12, 0, 0, 0), up = Date.now();
window.damage = async () => {
  const w = (id, kind, name) => ({ id, date: today, start: at + 6e5, finish: at + 36e5, name, kind, avg: null, max: null, updated_at: up, deleted: 0 });
  await db.merge({ workouts: [w('w1', 'length', ''), w('w2', 'constructor', ''), w('w3', 1e15, '')], tasks: [{ id: 'far', title: 'From the far future', notes: '', done: 0, deleted: 0, updated_at: 4e12 }],
    outside: [{ id: 'appointments', value: '{"calendars":[{"id":1,"name":{"toString":null}}],"list":[{"cal":1,"title":{"toString":null},"from":' + at + ',"to":' + (at + 36e5) + '}]}', updated_at: up, deleted: 0 }] });
};
window.brokenPage = () => { registerPages({ journal: { render() { throw new Error('on purpose'); } } }); go('journal'); };
window.damageReady = true;
