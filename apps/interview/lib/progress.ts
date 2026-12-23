import { codeProblems, questions, stories } from '@/lib/curriculum';
import { cardLimit, completedWeeks, validCard, type AnswerCard } from '@/lib/interview-stops';
import { validLabs, type LabRecords } from '@/lib/lab/history';
import { compactHistory, dueIds } from '@/lib/spacing';

type Attempt = { id: string; correct: boolean; at: number };
export type Session = { minutes: number; remaining: number; deadline: number | null; questionId: string };
export type Progress = {
  version: 1 | 2;
  labs?: LabRecords;
  lastExplanation?: string;
  uncertain?: string[];
  attempts: Attempt[];
  cards?: AnswerCard[];
  /** Self-graded blank-page recalls of a principle diagram, keyed by exercise id. */
  recalls?: Attempt[];
  completedWeeks?: string[];
  review: string[];
  drafts: Record<string, string>;
  notes: Record<string, string>;
  session: Session | null;
};
export const MAX_BACKUP_BYTES = 2_000_000;
export const STORAGE_KEY = 'next-stop:progress:v1';
export const emptyProgress = (): Progress => ({
  version: 1,
  attempts: [],
  review: [],
  drafts: {},
  notes: {},
  session: null,
});
const historyLimit = 500;
const questionIds = new Set(questions.map(q => q.id));
const exerciseIds = new Set([...questionIds, ...codeProblems.map(p => p.id)]);
const noteIds = new Set([
  ...stories.flatMap(s => Array.from({ length: 5 }, (_, i) => `${s.id}:${i}`)),
  ...codeProblems.map(p => `${p.id}:plan`),
  ...stories.map(s => `${s.id}:summary`),
]);
function byteLength(text: string) {
  return new TextEncoder().encode(text).byteLength;
}
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function textMap(value: unknown, allowed: Set<string>, max: number): value is Record<string, string> {
  return (
    record(value) &&
    Object.entries(value).every(([key, text]) => allowed.has(key) && typeof text === 'string' && text.length <= max)
  );
}
function attemptList(value: unknown): value is Attempt[] {
  return (
    Array.isArray(value) &&
    value.length <= 500 &&
    value.every(
      a =>
        record(a) &&
        typeof a.id === 'string' &&
        exerciseIds.has(a.id) &&
        typeof a.correct === 'boolean' &&
        typeof a.at === 'number' &&
        Number.isSafeInteger(a.at) &&
        a.at >= 0
    )
  );
}
export function parseProgress(raw: string): Progress {
  if (byteLength(raw) > MAX_BACKUP_BYTES) throw new Error('백업 파일이 너무 큽니다.');
  const value: unknown = JSON.parse(raw);
  if (
    !record(value) ||
    (value.version !== 1 && value.version !== 2) ||
    (value.version === 1 && (value.cards !== undefined || value.completedWeeks !== undefined)) ||
    (value.lastExplanation !== undefined &&
      (typeof value.lastExplanation !== 'string' || !exerciseIds.has(value.lastExplanation))) ||
    (value.uncertain !== undefined &&
      (!Array.isArray(value.uncertain) ||
        value.uncertain.length > exerciseIds.size ||
        !value.uncertain.every(id => typeof id === 'string' && exerciseIds.has(id)))) ||
    (value.completedWeeks !== undefined &&
      (!Array.isArray(value.completedWeeks) ||
        !value.completedWeeks.every(
          s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + 'T00:00:00Z').getUTCDay() === 1
        ))) ||
    (value.cards !== undefined &&
      (!Array.isArray(value.cards) || value.cards.length > cardLimit || !value.cards.every(validCard))) ||
    !attemptList(value.attempts) ||
    (value.labs !== undefined && (value.version !== 2 || !validLabs(value.labs, exerciseIds))) ||
    (value.recalls !== undefined && (value.version !== 2 || !attemptList(value.recalls))) ||
    !Array.isArray(value.review) ||
    value.review.length > exerciseIds.size ||
    !value.review.every(id => typeof id === 'string' && exerciseIds.has(id)) ||
    !textMap(value.drafts, new Set(codeProblems.map(p => p.id)), 20000) ||
    !textMap(value.notes, noteIds, 10000)
  )
    throw new Error('지원하는 연습 기록 파일이 아닙니다.');
  if (value.session !== null) {
    const s = value.session;
    if (
      !record(s) ||
      typeof s.minutes !== 'number' ||
      ![5, 10, 15].includes(s.minutes) ||
      typeof s.remaining !== 'number' ||
      !Number.isFinite(s.remaining) ||
      s.remaining < 0 ||
      s.remaining > Number(s.minutes) * 60 ||
      (s.deadline !== null &&
        (typeof s.deadline !== 'number' || !Number.isSafeInteger(s.deadline) || s.deadline < 0)) ||
      typeof s.questionId !== 'string' ||
      !questionIds.has(s.questionId)
    )
      throw new Error('연습 세션 정보가 올바르지 않습니다.');
  }
  return {
    version: value.version,
    ...(value.labs !== undefined && { labs: value.labs }),
    ...(value.completedWeeks !== undefined && { completedWeeks: value.completedWeeks as string[] }),
    ...(typeof value.lastExplanation === 'string' && { lastExplanation: value.lastExplanation }),
    ...(Array.isArray(value.uncertain) && { uncertain: [...new Set<string>(value.uncertain)] }),
    ...(value.cards !== undefined && { cards: value.cards as AnswerCard[] }),
    ...(value.recalls !== undefined && { recalls: value.recalls as Attempt[] }),
    attempts: value.attempts as Attempt[],
    review: [...new Set(value.review as string[])],
    drafts: { ...value.drafts },
    notes: { ...value.notes },
    session: value.session as Session | null,
  };
}
export function markForReview(progress: Progress, id: string): Progress {
  return {
    ...progress,
    lastExplanation: id,
    uncertain: [...new Set([...(progress.uncertain ?? []), id])],
    review: [...new Set([...progress.review, id])],
  };
}
export function recordAttempt(progress: Progress, id: string, correct: boolean, now = Date.now()): Progress {
  const updated = {
    ...progress,
    ...(progress.uncertain?.includes(id) && { uncertain: progress.uncertain.filter(item => item !== id) }),
    attempts: compactHistory([...progress.attempts, { id, correct, at: now }], historyLimit),
    review: correct ? progress.review.filter(item => item !== id) : [...new Set([...progress.review, id])],
  };
  const weeks = completedWeeks(updated);
  return weeks.length ? { ...updated, version: 2, completedWeeks: weeks } : updated;
}
export function recordCard(progress: Progress, card: AnswerCard): Progress {
  const updated = { ...progress, cards: [...(progress.cards ?? []), card].slice(-cardLimit) };
  return { ...updated, version: 2, completedWeeks: completedWeeks(updated) };
}
export function recordRecall(progress: Progress, id: string, correct: boolean, now = Date.now()): Progress {
  const updated = {
    ...progress,
    recalls: compactHistory([...(progress.recalls ?? []), { id, correct, at: now }], historyLimit),
  };
  return { ...updated, version: 2, completedWeeks: completedWeeks(updated) };
}
/** Bookmarked or missed exercises first, then concept questions whose spaced review day has arrived. */
export function reviewQueue(progress: Progress, now: number) {
  const due = dueIds(
    progress.attempts,
    questions.map(q => q.id),
    now
  );
  return [...new Set([...progress.review, ...due])];
}
/** Code problems with real work to resume: edited code or a whiteboard plan. Curriculum order, not recency. */
export function resumableCodeProblems(progress: Progress) {
  return codeProblems.filter(problem => {
    const code = progress.drafts[problem.id]?.trim() ?? '';
    const plan = progress.notes[`${problem.id}:plan`]?.trim() ?? '';
    return (code !== '' && code !== problem.starter.trim()) || plan !== '';
  });
}
export function understoodIds(progress: Progress) {
  const latest = new Map(progress.attempts.map(attempt => [attempt.id, attempt.correct]));
  return new Set([...latest].filter(([id, correct]) => correct && !progress.uncertain?.includes(id)).map(([id]) => id));
}
export function remainingSeconds(session: Session, now: number) {
  return session.deadline === null
    ? session.remaining
    : Math.max(0, Math.min(session.minutes * 60, Math.ceil((session.deadline - now) / 1000)));
}
export function localDateKey(timestamp: number) {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}
