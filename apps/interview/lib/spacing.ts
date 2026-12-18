type Graded = { id: string; correct: boolean; at: number };

/** Days to wait after the 1st, 2nd, 3rd and 4th successful day. One more success retires the item. */
export const reviewIntervals = [1, 3, 7, 21] as const;

export type Schedule =
  | { state: 'new' }
  | { state: 'due' | 'waiting'; streak: number; dueAt: number }
  | { state: 'done'; streak: number };

function dayStart(at: number, addDays = 0) {
  const date = new Date(at);
  date.setHours(0, 0, 0, 0);
  // setDate keeps local midnight across daylight saving changes.
  date.setDate(date.getDate() + addDays);
  return date.getTime();
}

/**
 * Derives the next review day from graded history alone. A miss restarts the ladder and is due
 * immediately. Repeated successes on one local day earn a single step, so cramming cannot retire an item.
 */
export function scheduleOf(history: readonly Graded[], id: string, now: number): Schedule {
  let streak = 0;
  let creditedDay: number | undefined;
  let anchor: number | undefined;
  for (const entry of history) {
    if (entry.id !== id) continue;
    const day = dayStart(entry.at);
    if (!entry.correct) {
      streak = 0;
      creditedDay = undefined;
      anchor = day;
    } else if (creditedDay !== day) {
      streak += 1;
      creditedDay = day;
      anchor = day;
    }
  }
  if (anchor === undefined) return { state: 'new' };
  if (streak === 0) return { state: 'due', streak, dueAt: anchor };
  const interval = reviewIntervals[streak - 1];
  if (interval === undefined) return { state: 'done', streak };
  const dueAt = dayStart(anchor, interval);
  return { state: now >= dueAt ? 'due' : 'waiting', streak, dueAt };
}

/**
 * Trims history to `limit` without changing any schedule. Only entries scheduleOf ignores are dropped,
 * oldest first: those before an item's latest miss, and repeat successes within one local day.
 */
export function compactHistory<T extends Graded>(history: readonly T[], limit: number): T[] {
  let excess = history.length - limit;
  if (excess <= 0) return [...history];
  const lastMiss = new Map<string, number>();
  history.forEach((entry, index) => {
    if (!entry.correct) lastMiss.set(entry.id, index);
  });
  const credited = new Map<string, number>();
  return history.filter((entry, index) => {
    const day = dayStart(entry.at);
    const counts = index >= (lastMiss.get(entry.id) ?? 0) && (!entry.correct || credited.get(entry.id) !== day);
    if (counts && entry.correct) credited.set(entry.id, day);
    if (counts || excess <= 0) return true;
    excess -= 1;
    return false;
  });
}

/** Ids whose review day has arrived, longest overdue first. */
export function dueIds(history: readonly Graded[], ids: readonly string[], now: number) {
  return ids
    .flatMap(id => {
      const schedule = scheduleOf(history, id, now);
      return schedule.state === 'due' ? [{ id, dueAt: schedule.dueAt }] : [];
    })
    .toSorted((a, b) => a.dueAt - b.dueAt)
    .map(item => item.id);
}

/** Whole local days from now until a review day: 0 is today, 1 is tomorrow. */
export function daysUntil(dueAt: number, now: number) {
  return Math.max(0, Math.round((dayStart(dueAt) - dayStart(now)) / 86_400_000));
}
