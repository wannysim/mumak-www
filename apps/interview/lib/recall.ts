import { principles } from '@/lib/principles';
import type { Progress } from '@/lib/progress';
import { dueIds, scheduleOf } from '@/lib/spacing';

/** New diagrams introduced per session, so a first visit is not a wall of unseen cards. */
const NEW_PER_SESSION = 3;
/** A session stays short enough to finish between two stations. */
const SESSION_LIMIT = 8;

const lessonIds = [...principles.keys()];

/** What blank-page recall should look like right now, derived from the recall history alone. */
export function recallPlan(progress: Progress, now: number) {
  const history = progress.recalls ?? [];
  const due = dueIds(history, lessonIds, now);
  const schedules = lessonIds.map(id => ({ id, schedule: scheduleOf(history, id, now) }));
  const fresh = schedules.filter(item => item.schedule.state === 'new').map(item => item.id);
  const waiting = schedules.flatMap(item => (item.schedule.state === 'waiting' ? [item.schedule.dueAt] : []));
  return {
    /** Overdue diagrams first; new ones only fill what is left of a short session. */
    queue: [...due, ...fresh.slice(0, NEW_PER_SESSION)].slice(0, SESSION_LIMIT),
    due: due.length,
    retired: schedules.filter(item => item.schedule.state === 'done').length,
    total: lessonIds.length,
    nextDueAt: waiting.length ? Math.min(...waiting) : undefined,
  };
}
