// The archive: tasks, goals and directions you keep but no longer want to see. Nothing is deleted.
// Archiving a goal hides its tasks, archiving a direction hides its goals and their tasks; only the thing itself is marked, so bringing it back brings back all of it.
import { state, commit } from './state.js';

const ids = (list) => new Set(list.map((x) => x.id));
export const activeDirections = () => state.directions.filter((d) => !d.archived);
export function activeGoals() { const off = ids(state.directions.filter((d) => d.archived)); return state.goals.filter((g) => !g.archived && !off.has(g.directionId)); }
// What the pages show. Only the archive itself, backups and the count of finished tasks use state.tasks.
export function activeTasks() {
  const on = ids(activeGoals()), off = ids(state.goals.filter((g) => !on.has(g.id)));
  return state.tasks.filter((t) => !t.archived && !off.has(t.goalId));
}
// What you archived yourself, without the things that are only hidden because they are inside.
export function archived() {
  const hidden = ids(state.directions.filter((d) => d.archived)), goals = state.goals.filter((g) => g.archived && !hidden.has(g.directionId)), on = ids(activeGoals()), known = ids(state.goals);
  return { directions: state.directions.filter((d) => d.archived), goals, tasks: state.tasks.filter((t) => t.archived && (!known.has(t.goalId) || on.has(t.goalId))) };
}
export function setArchived(thing, value) { thing.archived = value; commit(); }
