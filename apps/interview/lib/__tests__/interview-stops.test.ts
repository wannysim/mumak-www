import { cardLimit, nextStop, stopCount, type AnswerCard } from '../interview-stops';
import { emptyProgress, parseProgress, recordCard } from '../progress';

const monday = new Date(2026, 10, 30, 12).getTime();
const wed = new Date(2026, 11, 2, 20).getTime();
const sun = new Date(2026, 11, 6, 23).getTime();
const card: AnswerCard = {
  topic: 'race',
  answer: '요청 ID',
  followup: '왜요?',
  reply: '늦은 응답은 무시해요.',
  at: monday,
};

it('counts distinct local practice days across formats, retaining earned weeks after old cards expire', () => {
  const progress = recordCard(
    { ...emptyProgress(), cards: [card, { ...card, at: wed }], attempts: [{ id: 'race', at: monday, correct: false }] },
    { ...card, at: sun }
  );
  expect(progress.version).toBe(2);
  expect(stopCount(progress, sun)).toBe(3);
  expect(stopCount(progress, new Date(2026, 11, 7).getTime())).toBe(0);
  expect(parseProgress(JSON.stringify({ ...progress, cards: [], attempts: [] })).completedWeeks).toEqual([
    '2026-11-30',
  ]);
});

it('opens a review question, rotates topics and revisits previous answers after a week', () => {
  expect(nextStop({ ...emptyProgress(), review: ['state-snapshot'] }, monday).id).toBe('state-snapshot');
  expect(nextStop({ ...emptyProgress(), cards: [card] }, wed).id).not.toBe('race');
  expect(nextStop({ ...emptyProgress(), cards: [card] }, new Date(2026, 11, 7, 12).getTime()).id).toBe('race');
  expect(nextStop({ ...emptyProgress(), notes: { 'ownership:0': '배포 오류' } }, wed).id).toBe('ownership');
});

it('accepts old backups and rejects malformed or oversized answer history', () => {
  expect(parseProgress(JSON.stringify(emptyProgress()))).toEqual(emptyProgress());
  for (const cards of [
    [{ ...card, reply: ' ' }],
    [{ ...card, topic: 'unknown' }],
    Array.from({ length: cardLimit + 1 }, () => ({ ...card })),
  ]) {
    expect(() => parseProgress(JSON.stringify({ ...emptyProgress(), version: 2, cards }))).toThrow(
      '지원하는 연습 기록 파일이 아닙니다.'
    );
  }
});
