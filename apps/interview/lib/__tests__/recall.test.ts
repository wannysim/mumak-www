import { describe, expect, it } from 'vitest';

import { stopCount } from '../interview-stops';
import { chapters } from '../principles';
import { emptyProgress, parseProgress, recordAttempt, recordRecall, reviewQueue } from '../progress';
import { recallPlan } from '../recall';

const at = (day: number, hour = 9) => new Date(2026, 0, day, hour).getTime();
const ids = chapters.flatMap(chapter => chapter.lessons.map(lesson => lesson.id));
const UNSUPPORTED_FILE = '지원하는 연습 기록 파일이 아닙니다.';

describe('blank-page recall', () => {
  it('starts with three new diagrams and keeps offering the next unseen ones', () => {
    const plan = recallPlan(emptyProgress(), at(5));
    expect(plan).toMatchObject({ queue: ids.slice(0, 3), due: 0, retired: 0, total: ids.length });
    expect(plan.nextDueAt).toBeUndefined();
    const once = recordRecall(emptyProgress(), ids[0]!, true, at(5));
    expect(recallPlan(once, at(5, 10))).toMatchObject({ queue: ids.slice(1, 4), nextDueAt: at(6, 0) });
  });
  it('puts due diagrams before new ones, a miss due the same day', () => {
    let progress = recordRecall(emptyProgress(), ids[0]!, true, at(5));
    progress = recordRecall(progress, ids[1]!, false, at(5));
    expect(recallPlan(progress, at(5, 10)).queue).toEqual([ids[1], ...ids.slice(2, 5)]);
    expect(recallPlan(progress, at(6)).queue).toEqual([ids[1], ids[0], ...ids.slice(2, 5)]);
  });
  it('clears a backlog before adding new diagrams and stays short', () => {
    const progress = ids.slice(0, 10).reduce((p, id) => recordRecall(p, id, false, at(5)), emptyProgress());
    const plan = recallPlan(progress, at(6));
    expect(plan.due).toBe(10);
    expect(plan.queue).toEqual(ids.slice(0, 8));
  });
  it('stores recalls with the rest of the record and counts them as a day of practice', () => {
    const progress = recordRecall(emptyProgress(), 'event-loop', true, at(5));
    expect(progress.version).toBe(2);
    expect(parseProgress(JSON.stringify(progress))).toEqual(progress);
    // 2026-01-05 is a Monday.
    expect(stopCount(progress, at(5))).toBe(1);
    for (const recalls of [[{ id: 'unknown', correct: true, at: 1 }], [{ id: 'event-loop', at: 1 }], 'x'])
      expect(() => parseProgress(JSON.stringify({ ...progress, recalls }))).toThrow(UNSUPPORTED_FILE);
    expect(() => parseProgress(JSON.stringify({ ...progress, version: 1, completedWeeks: undefined }))).toThrow(
      UNSUPPORTED_FILE
    );
  });
  it('brings a correctly answered question back on its review day without a bookmark', () => {
    const progress = recordAttempt(emptyProgress(), 'event-loop', true, at(5));
    expect(progress.review).toEqual([]);
    expect(reviewQueue(progress, at(5, 23))).toEqual([]);
    expect(reviewQueue(progress, at(6, 0))).toEqual(['event-loop']);
    const bookmarked = { ...recordAttempt(progress, 'closures', false, at(6)), review: ['cart', 'closures'] };
    expect(reviewQueue(bookmarked, at(6, 1))).toEqual(['cart', 'closures', 'event-loop']);
  });

  it('keeps a graduated diagram retired when later practice overflows the stored history', () => {
    const [first, second] = chapters.flatMap(chapter => chapter.lessons).map(lesson => lesson.id);
    const start = new Date(2026, 0, 1, 9).getTime();
    let progress = emptyProgress();
    for (const day of [0, 1, 4, 11, 32]) progress = recordRecall(progress, first!, true, start + day * 86_400_000);
    const later = start + 40 * 86_400_000;
    for (let turn = 0; turn < 600; turn += 1) progress = recordRecall(progress, second!, turn % 2 === 0, later + turn);

    expect(progress.recalls).toHaveLength(500);
    expect(parseProgress(JSON.stringify(progress))).toEqual(progress);
    const plan = recallPlan(progress, later + 1000);
    expect(plan.retired).toBe(1);
    expect(plan.queue).not.toContain(first);
    expect(plan.queue[0]).toBe(second);
  });
});
