import { principles } from '@/lib/principles';
import type { Progress } from '@/lib/progress';
import { daysUntil, dueIds, scheduleOf } from '@/lib/spacing';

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

export type RecallLesson = NonNullable<ReturnType<typeof principles.get>>;
type RecallResult = { id: string; correct: boolean; next: string };
/** One sitting of blank-page recall. The web and the terminal both step through this. */
export type RecallSession = { queue: string[]; index: number; results: RecallResult[]; nextDays?: number };

export function whenLabel(days: number) {
  return days === 0 ? '오늘' : days === 1 ? '내일' : `${days}일 뒤`;
}
/** Where a diagram goes after this result, in the words shown to the learner. */
export function nextVisit(progress: Progress, id: string, correct: boolean, now: number) {
  const schedule = scheduleOf([...(progress.recalls ?? []), { id, correct, at: now }], id, now);
  if (schedule.state === 'done') return '다섯 번 떠올렸어요. 이 그림은 졸업이에요.';
  if (schedule.state === 'new' || schedule.streak === 0) return '오늘 다시 만나요.';
  return `${whenLabel(daysUntil(schedule.dueAt, now))} 다시 만나요.`;
}
/** The three steps and the rule, each recalled, missed, or not judged yet. */
export type RecallMarks = readonly (boolean | undefined)[];
/** Nothing is assumed: comparing leaves every part to be judged, and giving up misses them all. */
export function startMarks(known: boolean): RecallMarks {
  return Array.from({ length: 4 }, () => (known ? undefined : false));
}
/** A card is graded only once every part is judged, so a success is never recorded by default. */
export function recallVerdict(marks: RecallMarks) {
  const left = marks.filter(mark => mark === undefined).length;
  const missed = marks.filter(mark => mark === false).length;
  return {
    left,
    correct: !left && !missed,
    action: left ? `${left}곳 더 표시해 주세요` : missed ? `${missed}곳 놓침 · 기록하고 다음` : '다 떠올렸어요 · 다음',
  };
}
/** The queue is fixed when the sitting opens, so grading a card never reshuffles the rest. */
export function startRecall(progress: Progress, now: number): RecallSession {
  const plan = recallPlan(progress, now);
  return {
    queue: plan.queue,
    index: 0,
    results: [],
    nextDays: plan.nextDueAt === undefined ? undefined : daysUntil(plan.nextDueAt, now),
  };
}
export function currentLesson(session: RecallSession) {
  return principles.get(session.queue[session.index] ?? '');
}
/** `progress` is the record before this result is saved. */
export function gradeRecall(session: RecallSession, progress: Progress, correct: boolean, at: number): RecallSession {
  const id = session.queue[session.index]!;
  return {
    ...session,
    index: session.index + 1,
    results: [...session.results, { id, correct, next: nextVisit(progress, id, correct, at) }],
  };
}
/** A second pass over only the cards that were missed. */
export function retryMissed(session: RecallSession): RecallSession {
  return {
    ...session,
    queue: session.results.filter(result => !result.correct).map(result => result.id),
    index: 0,
    results: [],
  };
}
