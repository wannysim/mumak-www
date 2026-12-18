import { describe, expect, it } from 'vitest';

import { daysUntil, dueIds, scheduleOf } from '../spacing';

const at = (day: number, hour = 9) => new Date(2026, 0, day, hour).getTime();
const pass = (day: number, hour?: number, id = 'a') => ({ id, correct: true, at: at(day, hour) });
const miss = (day: number, hour?: number, id = 'a') => ({ id, correct: false, at: at(day, hour) });

describe('spaced review schedule', () => {
  it('walks the 1, 3, 7, 21 day ladder on local day boundaries and then retires', () => {
    expect(scheduleOf([], 'a', at(1))).toEqual({ state: 'new' });
    const history = [pass(1, 22)];
    // Studied late at night: still waiting that night, due from the next midnight rather than 24 hours later.
    expect(scheduleOf(history, 'a', at(1, 23))).toEqual({ state: 'waiting', streak: 1, dueAt: at(2, 0) });
    expect(scheduleOf(history, 'a', at(2, 0)).state).toBe('due');
    history.push(pass(2));
    expect(scheduleOf(history, 'a', at(4, 23)).state).toBe('waiting');
    expect(scheduleOf(history, 'a', at(5, 0))).toEqual({ state: 'due', streak: 2, dueAt: at(5, 0) });
    history.push(pass(5));
    expect(scheduleOf(history, 'a', at(12, 0))).toEqual({ state: 'due', streak: 3, dueAt: at(12, 0) });
    history.push(pass(12));
    expect(scheduleOf(history, 'a', at(32, 23)).state).toBe('waiting');
    expect(scheduleOf(history, 'a', at(33, 0)).state).toBe('due');
    history.push(pass(33));
    expect(scheduleOf(history, 'a', at(400))).toEqual({ state: 'done', streak: 5 });
  });
  it('gives one step per day so repeating an answer cannot retire it', () => {
    const crammed = [pass(1, 9), pass(1, 10), pass(1, 11), pass(1, 12), pass(1, 13)];
    expect(scheduleOf(crammed, 'a', at(1, 14))).toEqual({ state: 'waiting', streak: 1, dueAt: at(2, 0) });
  });
  it('restarts after a miss: due at once, and relearning the same day comes back tomorrow', () => {
    const lapsed = [pass(1), pass(2), pass(5), miss(12)];
    expect(scheduleOf(lapsed, 'a', at(12, 10))).toEqual({ state: 'due', streak: 0, dueAt: at(12, 0) });
    expect(scheduleOf([...lapsed, pass(12, 11)], 'a', at(12, 12))).toEqual({
      state: 'waiting',
      streak: 1,
      dueAt: at(13, 0),
    });
    expect(scheduleOf([...lapsed, miss(40)], 'a', at(40)).state).toBe('due');
  });
  it('ignores other ids and lists due ids from the longest overdue', () => {
    const history = [pass(1, 9, 'a'), pass(2, 9, 'b'), miss(4, 9, 'c'), pass(9, 9, 'd')];
    expect(scheduleOf(history, 'zzz', at(9))).toEqual({ state: 'new' });
    expect(dueIds(history, ['d', 'c', 'b', 'a', 'unseen'], at(9, 10))).toEqual(['a', 'b', 'c']);
  });
  it('counts whole local days until a review day', () => {
    expect(daysUntil(at(2, 0), at(1, 23))).toBe(1);
    expect(daysUntil(at(5, 0), at(2, 8))).toBe(3);
    expect(daysUntil(at(1, 0), at(3))).toBe(0);
  });
});
