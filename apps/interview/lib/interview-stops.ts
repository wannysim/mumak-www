import { questions, stories } from '@/lib/curriculum';
import type { Progress } from '@/lib/progress';

export const answerLimit = 1200;
export const cardLimit = 90;
export type AnswerCard = {
  topic: string;
  at: number;
  answer: string;
  followup: string;
  reply: string;
};

export const stopTopics = [
  ...questions.map(q => ({
    id: q.id,
    title: q.title,
    prompt: q.format === 'prediction' ? '코드의 출력 순서와 그 이유를 설명해 주세요.' : q.prompt,
    code: q.code,
    hint: q.explanation,
    followup: q.followup ?? '예시에서 조건 하나를 바꾸면 결과가 어떻게 달라질까요?',
  })),
  ...stories.map(s => ({
    id: s.id,
    title: s.title,
    prompt: s.prompt,
    code: undefined,
    hint: '최근 한 장면을 떠올리고, 직접 결정한 일 하나부터 이야기해 보세요.',
    followup: s.probes[0]!,
  })),
  {
    id: 'today-at-work',
    title: '오늘 한 일',
    prompt: '오늘 직접 고치거나 결정한 일 하나를 들려주세요.',
    code: undefined,
    hint: '작은 버그도 좋아요. 누가 어떤 불편을 겪었는지 떠올려 보세요.',
    followup: '그 선택이 도움이 됐다는 걸 어떻게 확인했나요?',
  },
];

export function validCard(value: unknown): value is AnswerCard {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    stopTopics.some(t => t.id === v.topic) &&
    typeof v.at === 'number' &&
    Number.isSafeInteger(v.at) &&
    v.at >= 0 &&
    Number.isFinite(new Date(v.at).getTime()) &&
    [v.answer, v.followup, v.reply].every(s => typeof s === 'string' && s.trim().length > 0 && s.length <= answerLimit)
  );
}

export function nextStop(progress: Progress, now: number) {
  const cards = progress.cards ?? [];
  const lastTime = (id: string) => cards.findLast(c => c.topic === id)?.at ?? 0;
  const weekAgo = new Date(now);
  weekAgo.setDate(weekAgo.getDate() - 7);
  const due = cards.find(c => lastTime(c.topic) <= weekAgo.getTime());
  const candidates = [
    ...progress.review,
    ...stories
      .filter(s => Object.keys(progress.notes).some(k => k.startsWith(s.id + ':') && progress.notes[k]?.trim()))
      .map(s => s.id),
    'race',
    ...questions.map(q => q.id),
  ];
  const ids = candidates.filter(id => stopTopics.some(t => t.id === id));
  const id = due?.topic ?? ids.toSorted((a, b) => lastTime(a) - lastTime(b))[0];
  return stopTopics.find(t => t.id === id)!;
}

export function weekOf(at: number) {
  const date = new Date(at);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function weeklyStops(progress: Progress) {
  const weeks = new Map<number, Set<string>>();
  for (const { at } of [...progress.attempts, ...(progress.cards ?? []), ...(progress.recalls ?? [])]) {
    const week = weekOf(at);
    const days = weeks.get(week) ?? new Set<string>();
    days.add(new Date(at).toDateString());
    weeks.set(week, days);
  }
  return weeks;
}

export function completedWeeks(progress: Progress) {
  const keys = new Set(progress.completedWeeks);
  for (const [week, days] of weeklyStops(progress)) {
    if (days.size < 3 || !Number.isFinite(week)) continue;
    keys.add(weekKey(week));
  }
  return [...keys].toSorted((a, b) => b.localeCompare(a));
}

function weekKey(week: number) {
  const monday = new Date(week);
  return [
    monday.getFullYear(),
    String(monday.getMonth() + 1).padStart(2, '0'),
    String(monday.getDate()).padStart(2, '0'),
  ].join('-');
}

export function stopCount(progress: Progress, at: number) {
  const week = weekOf(at);
  if (progress.completedWeeks?.includes(weekKey(week))) return 3;
  return Math.min(3, weeklyStops(progress).get(week)?.size ?? 0);
}
