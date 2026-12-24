import type { Session } from './model';

type Result = { at: number; input: string; prediction: string; answer: string };
export type LabRecord = {
  at: number;
  input: string;
  initial?: number;
  position: number;
  prediction: string;
  explanation: string;
  finished: boolean;
  runs: Record<string, number>;
  last?: Result;
  mark?: { at: number; on: boolean };
  memo?: { at: number; text: string };
};
export type LabRecords = Record<string, LabRecord>;

export function recordLab(
  previous: LabRecord | undefined,
  before: Session,
  next: Session,
  device: string,
  toggle = false,
  now = Date.now()
): LabRecord {
  // A marker is independent of the running experiment and its last study date.
  if (toggle && previous)
    return { ...previous, mark: { at: Math.max(now, (previous.mark?.at ?? 0) + 1), on: !previous.mark?.on } };
  const at = Math.max(now, (previous?.at ?? 0) + 1);
  const { input, position, prediction, answer, initial, explanation = '' } = next;
  const done = position > 0 && position === next.steps.length;
  const finished = before.steps === next.steps && !!previous?.finished;
  const runs = { ...previous?.runs };
  if (done && !finished) runs[device] = (runs[device] ?? 0) + 1;
  return {
    at,
    input,
    position,
    prediction,
    initial,
    explanation,
    runs,
    finished: finished || done,
    last: done ? { at, input, prediction, answer } : previous?.last,
    memo: done && explanation !== (before.explanation ?? '') ? { at, text: explanation } : previous?.memo,
    mark: toggle ? { at, on: !previous?.mark?.on } : previous?.mark,
  };
}

function newer<T extends { at: number }>(a?: T, b?: T) {
  return !a || (b && b.at >= a.at) ? b : a;
}

// A retry may include completions already acknowledged by another session.
// Per-device totals merge without replaying them or losing offline reviews.
export function mergeLabs(remote: LabRecords = {}, local: LabRecords = {}) {
  const merged = { ...remote };
  for (const [id, b] of Object.entries(local)) {
    const a = remote[id];
    if (!a) {
      merged[id] = b;
      continue;
    }
    const runs = { ...a.runs };
    for (const [key, n] of Object.entries(b.runs)) runs[key] = Math.max(runs[key] ?? 0, n);
    merged[id] = {
      ...(a.at > b.at ? a : b),
      runs,
      last: newer(a.last, b.last),
      memo: newer(a.memo, b.memo),
      mark: newer(a.mark, b.mark),
    };
  }
  return merged;
}

/** A record exists as soon as an input is typed, so "started" needs a step taken, a finished run or a mark. */
export function labStarted(record?: LabRecord) {
  return !!record && (record.position > 0 || record.finished || !!record.last || !!record.mark?.on);
}
// One ladder on one noun (실험 전 → 실험 중 → 실험 완료), and the learner's own mark keeps the button's wording.
export function labStatus(record?: LabRecord) {
  if (!labStarted(record)) return '실험 전';
  return record!.mark?.on ? '이해했어요' : record!.last ? '실험 완료' : '실험 중';
}
export function labDetail(record?: LabRecord) {
  if (!record || !labStarted(record)) return labStatus(record);
  const count = Object.values(record.runs).reduce((a, b) => a + b, 0);
  const date = new Date(record.at).toLocaleDateString('ko-KR');
  return [labStatus(record), count + '회', date].join(' · ');
}
export function labSummary(records: LabRecords = {}, total: number) {
  const all = Object.values(records);
  const completed = all.filter(r => r.mark?.on).length;
  const tried = all.filter(r => r.last).length;
  return { completed, text: '이해했어요 ' + completed + '/' + total + ' · 실험 완료 ' + tried };
}

export function labEntries(records: LabRecords = {}) {
  return Object.entries(records)
    .filter(([, record]) => labStarted(record))
    .toSorted(([, a], [, b]) => b.at - a.at)
    .map(([id, record]) => {
      const { last, memo } = record;
      const text = [
        '현재 단계 ' + record.position + ' · 조건 ' + record.input,
        record.prediction && '현재 예측 ' + record.prediction,
        last && '마지막 실험 · ' + last.input,
        last && '예측 ' + (last.prediction || '생략') + ' · 결과 ' + last.answer,
        memo?.text && '내 답변 · ' + memo.text,
      ]
        .filter(Boolean)
        .join('\n');
      return { id, detail: labDetail(record), text };
    });
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function bounded(value: unknown, max: number) {
  return typeof value === 'string' && value.length <= max;
}
function time(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value < 8640000000000000;
}
export function validLabs(value: unknown, ids: Set<string>): value is LabRecords {
  return (
    object(value) &&
    Object.entries(value).every(
      ([id, r]) =>
        ids.has(id) &&
        object(r) &&
        time(r.at) &&
        bounded(r.input, 80) &&
        bounded(r.prediction, 80) &&
        bounded(r.explanation, 1000) &&
        typeof r.finished === 'boolean' &&
        (r.initial === undefined ||
          (typeof r.initial === 'number' && Number.isInteger(r.initial) && Math.abs(r.initial) <= 999999)) &&
        typeof r.position === 'number' &&
        Number.isSafeInteger(r.position) &&
        r.position >= 0 &&
        object(r.runs) &&
        Object.entries(r.runs).every(
          ([key, n]) => /^[a-f0-9-]{36}$/.test(key) && typeof n === 'number' && Number.isSafeInteger(n) && n > 0
        ) &&
        (r.mark === undefined || (object(r.mark) && time(r.mark.at) && typeof r.mark.on === 'boolean')) &&
        (r.memo === undefined || (object(r.memo) && time(r.memo.at) && bounded(r.memo.text, 1000))) &&
        (r.last === undefined ||
          (object(r.last) &&
            time(r.last.at) &&
            bounded(r.last.input, 80) &&
            bounded(r.last.prediction, 80) &&
            bounded(r.last.answer, 4096)))
    )
  );
}
