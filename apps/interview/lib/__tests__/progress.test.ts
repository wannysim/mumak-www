import { codeProblems, stories } from '../curriculum';
import { recordLab } from '../lab/history';
import { move, start } from '../lab/model';
import {
  attemptLabel,
  emptyProgress,
  incomingChanges,
  incomingText,
  localDateKey,
  markForReview,
  parseProgress,
  practiceCount,
  recordAttempt,
  recordCard,
  recordRecall,
  remainingSeconds,
  replacedText,
  resumableCodeProblems,
  understoodIds,
  type Progress,
} from '../progress';

const UNSUPPORTED_FILE = '지원하는 연습 기록 파일이 아닙니다.';
const INVALID_SESSION = '연습 세션 정보가 올바르지 않습니다.';

describe('durable practice records', () => {
  it('revisits a lucky guess until a later confident answer', () => {
    const graded = recordAttempt(emptyProgress(), 'event-loop', true);
    const unsure = parseProgress(JSON.stringify(markForReview(graded, 'event-loop')));
    expect(unsure.attempts).toEqual(graded.attempts);
    expect(unsure.review).toEqual(['event-loop']);
    expect(understoodIds(unsure).has('event-loop')).toBe(false);
    const learned = recordAttempt(unsure, 'event-loop', true);
    expect(understoodIds(learned).has('event-loop')).toBe(true);
    expect(learned.review).toEqual([]);
  });
  it('round trips notes, drafts and a paused session', () => {
    const p = {
      ...emptyProgress(),
      notes: { 'ownership:0': '내가 해결한 문제' },
      drafts: { cart: 'function solve() {}' },
      session: { minutes: 5, remaining: 200, deadline: null, questionId: 'event-loop' },
    };
    expect(parseProgress(JSON.stringify(p))).toEqual(p);
    expect(parseProgress(JSON.stringify(emptyProgress()))).toEqual(emptyProgress());
  });
  it('rejects incompatible, corrupted and oversized data without migration guesses', () => {
    for (const raw of ['{}', 'null']) expect(() => parseProgress(raw)).toThrow(UNSUPPORTED_FILE);
    expect(() => parseProgress('bad')).toThrow(SyntaxError);
    expect(() => parseProgress('가'.repeat(700000))).toThrow('백업 파일이 너무 큽니다.');
    for (const patch of [
      { version: 3 },
      { notes: { unknown: 'text' } },
      { drafts: { cart: 'a'.repeat(20001) } },
      { review: ['unknown'] },
      { attempts: [{ id: 'event-loop', at: -1, correct: true }] },
    ])
      expect(() => parseProgress(JSON.stringify({ ...emptyProgress(), ...patch }))).toThrow(UNSUPPORTED_FILE);
    const invalidSession = { session: { minutes: 5, remaining: 999, deadline: null, questionId: 'event-loop' } };
    expect(() => parseProgress(JSON.stringify({ ...emptyProgress(), ...invalidSession }))).toThrow(INVALID_SESSION);
  });
  it('round trips large Unicode notes and drafts within the aggregate byte budget', () => {
    const progress = {
      ...emptyProgress(),
      notes: Object.fromEntries(
        stories.flatMap(s => Array.from({ length: 5 }, (_, i) => [`${s.id}:${i}`, '가'.repeat(10000)]))
      ),
      drafts: Object.fromEntries(codeProblems.map(p => [p.id, '나'.repeat(1000)])),
    };
    expect(parseProgress(JSON.stringify(progress))).toEqual(progress);
    expect(() =>
      parseProgress(
        JSON.stringify({
          ...progress,
          drafts: Object.fromEntries(codeProblems.map(p => [p.id, '나'.repeat(20000)])),
        })
      )
    ).toThrow('백업 파일이 너무 큽니다.');
  });
  it('preserves new whiteboard notes and existing version 1 data', () => {
    const progress = {
      ...emptyProgress(),
      notes: { 'list-reverse:plan': 'prev ← cur → next' },
      drafts: { 'window-unique': 'function solve(text) {}' },
    };
    expect(parseProgress(JSON.stringify(progress))).toEqual(progress);
  });
  it('validates active timer fields', () => {
    const session = { minutes: 10, remaining: 600, deadline: 1793500000000, questionId: 'race' };
    expect(parseProgress(JSON.stringify({ ...emptyProgress(), session })).session).toEqual(session);
    for (const patch of [
      { minutes: 8 },
      { remaining: -1 },
      { remaining: '3' },
      { deadline: -1 },
      { deadline: 'now' },
      { questionId: 'missing' },
    ])
      expect(() => parseProgress(JSON.stringify({ ...emptyProgress(), session: { ...session, ...patch } }))).toThrow(
        INVALID_SESSION
      );
  });
  it('adds incorrect answers to review once and removes them after success', () => {
    const wrong = recordAttempt(recordAttempt(emptyProgress(), 'event-loop', false, 100), 'event-loop', false, 200);
    expect(wrong.review).toEqual(['event-loop']);
    const right = recordAttempt(wrong, 'event-loop', true, 300);
    expect(right.review).toEqual([]);
    expect(right.attempts).toHaveLength(3);
    expect(parseProgress(JSON.stringify(right))).toEqual(right);
    expect(understoodIds(right).has('event-loop')).toBe(true);
    expect(understoodIds(recordAttempt(right, 'event-loop', false, 400)).has('event-loop')).toBe(false);
  });
  it('resumes only code problems with real work, in curriculum order', () => {
    const [starter, padded, blank, edited, planned, blankPlan] = codeProblems;
    const progress = {
      ...emptyProgress(),
      drafts: {
        [starter!.id]: starter!.starter,
        [padded!.id]: `\n${padded!.starter}\n  `,
        [blank!.id]: '  \n',
        [edited!.id]: '// 이어 쓸 코드',
      },
      notes: { [`${planned!.id}:plan`]: '경계 조건 먼저', [`${blankPlan!.id}:plan`]: '   ' },
    };
    expect(resumableCodeProblems(progress).map(problem => problem.id)).toEqual([edited!.id, planned!.id]);
    expect(resumableCodeProblems(emptyProgress())).toEqual([]);
    // A reset draft with a remaining plan still has work to resume.
    expect(
      resumableCodeProblems({ ...progress, notes: { [`${starter!.id}:plan`]: '계획' } }).map(problem => problem.id)
    ).toEqual([starter!.id, edited!.id]);
  });
  it('bounds attempt history', () => {
    let p = emptyProgress();
    for (let i = 0; i < 501; i++) p = recordAttempt(p, 'cart', true, i);
    expect(p.attempts).toHaveLength(500);
    // The first success of a day sets the review schedule, so a same-day repeat is dropped before it.
    expect(p.attempts.slice(0, 2).map(a => a.at)).toEqual([0, 2]);
  });
  it('names a graded attempt by its result, never as understanding', () => {
    // One right answer is all it takes to enter understoodIds, so the label must not claim more than that.
    const graded = recordAttempt(recordAttempt(emptyProgress(), 'event-loop', true), 'cart', true);
    expect(understoodIds(graded)).toEqual(new Set(['event-loop', 'cart']));
    expect(graded.attempts.map(attemptLabel)).toEqual(['맞힘', '통과']);
    expect(attemptLabel({ id: 'event-loop', correct: false })).toBe('한 번 더');
    expect(attemptLabel({ id: 'cart', correct: false })).toBe('한 번 더');
  });
  it('announces work that arrived from another device, but not bookkeeping', () => {
    const device = '12345678-aaaa-bbbb-cccc-123456789012';
    const news = (before: Progress, after: Progress) => incomingText(incomingChanges(before, after));
    const here = recordAttempt(emptyProgress(), 'event-loop', true, 1000);
    const idle = start('cart');
    const stepped = recordLab(undefined, idle, move(idle, 1), device);
    const elsewhere: Progress = {
      ...recordAttempt(recordAttempt(here, 'race', true, 2000), 'cart', false, 3000),
      version: 2,
      recalls: [{ id: 'cart', correct: true, at: 4000 }],
      cards: [{ topic: 'today-at-work', at: 5000, answer: '답', followup: '질문', reply: '답변' }],
      labs: { cart: stepped },
      notes: { 'ownership:0': '다른 기기 메모' },
    };
    expect(news(here, elsewhere)).toBe('풀이 2건 · 백지 회상 1건 · 답변 카드 1장 · 실험 1개 · 메모·코드');
    expect(news(emptyProgress(), here)).toBe('풀이 1건');
    // The same exercise answered again elsewhere is new work; so are a lab that moved on and a code draft.
    expect(news(here, recordAttempt(here, 'event-loop', false, 2000))).toBe('풀이 1건');
    expect(news(elsewhere, { ...elsewhere, labs: { cart: recordLab(stepped, idle, move(idle, 2), device) } })).toBe(
      '실험 1개'
    );
    expect(news(here, { ...here, drafts: { cart: 'function solve() {}' } })).toBe('메모·코드');
    // The same record, a moved timer, a bookmark, or a lab whose input was typed but never run is not news.
    expect(news(here, here)).toBe('');
    expect(
      news(here, {
        ...here,
        version: 2,
        review: ['race'],
        session: { minutes: 5, remaining: 300, deadline: null, questionId: 'race' },
        labs: { cart: recordLab(undefined, idle, { ...idle, prediction: '1' }, device) },
      })
    ).toBe('');
    // A reset elsewhere is named; trimming that rides along with new work is not.
    expect(news(elsewhere, emptyProgress())).toBe('메모·코드 · 지워진 기록 6건');
    expect(news(here, recordAttempt(emptyProgress(), 'race', true, 2000))).toBe('풀이 1건');
  });
  it('adds later arrivals to a notice that has not been read yet', () => {
    const here = recordAttempt(emptyProgress(), 'event-loop', true, 1000);
    const first = recordAttempt(recordAttempt(here, 'race', true, 2000), 'money', true, 3000);
    const second = { ...first, drafts: { cart: 'function solve() {}' } };
    const unread = incomingChanges(here, first);
    expect(incomingText(unread)).toBe('풀이 2건');
    // Without the earlier arrival the second poll would replace "풀이 2건" with only "메모·코드".
    expect(incomingText(incomingChanges(first, second))).toBe('메모·코드');
    expect(incomingText(incomingChanges(first, second, unread))).toBe('풀이 2건 · 메모·코드');
    expect(incomingText(incomingChanges(second, second, unread))).toBe('풀이 2건');
  });
  it('says what each side of a sync conflict would lose', () => {
    const shared = recordAttempt(emptyProgress(), 'event-loop', true, 1000);
    const server = recordAttempt(recordAttempt(shared, 'race', true, 2000), 'money', true, 3000);
    const here = { ...recordAttempt(shared, 'closures', true, 4000), notes: { 'ownership:0': '초안' } };
    expect(replacedText(server, here)).toBe('풀이 1건 · 메모·코드');
    expect(replacedText(here, server)).toBe('풀이 2건 · 메모·코드');
    // Work only on the kept side is not a loss, and neither is a bookmark.
    expect(replacedText(server, shared)).toBe('');
    expect(replacedText(shared, { ...shared, review: ['race'] })).toBe('');
  });
  it('counts one day of practice the same way for the today tab and the seven-day grid', () => {
    const at = new Date(2026, 10, 2, 9).getTime();
    const day = localDateKey(at);
    const practiced = recordCard(recordRecall(recordAttempt(emptyProgress(), 'cart', false, at), 'cart', true, at), {
      topic: 'today-at-work',
      at,
      answer: '답',
      followup: '질문',
      reply: '답변',
    });
    // A failed code run, a blank-page recall and an answer card each count once; another day counts nothing.
    expect(practiceCount(practiced, day)).toBe(3);
    expect(practiceCount(recordRecall(emptyProgress(), 'cart', true, at), day)).toBe(1);
    expect(practiceCount(practiced, localDateKey(at + 86_400_000))).toBe(0);
  });
  it('uses elapsed wall time, not a count of interval callbacks', () => {
    const session = { minutes: 5, remaining: 200, deadline: 300000, questionId: 'race' };
    expect(remainingSeconds(session, 100000)).toBe(200);
    expect(remainingSeconds(session, 500000)).toBe(0);
    expect(remainingSeconds(session, -1000)).toBe(300);
    expect(remainingSeconds({ ...session, deadline: null }, 500000)).toBe(200);
    const date = new Date(2026, 10, 1, 23, 30);
    expect(localDateKey(date.getTime())).toBe('2026-11-1');
  });
});
