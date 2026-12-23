import { createTestApp } from 'tui';
import { describe, expect, it, vi } from 'vitest';

import { questions, type Question } from '@/lib/curriculum';

import { createPracticeScreen } from '../terminal-practice';
import { TerminalSessionExpired } from '../terminal-progress';

function setup(columns = 108, rows = 26) {
  const quiz = questions.find(question => question.id === 'event-loop')!;
  const nextQuiz = questions.find(question => question.id === 'state-snapshot')!;
  const topic = {
    id: quiz.id,
    title: quiz.title,
    prompt: '출력 순서를 설명해 주세요.',
    followup: '타이머가 먼저 실행될까요?',
  };
  const options = {
    nextPractice: vi.fn(() => ({ quiz: nextQuiz, topic })).mockReturnValueOnce({ quiz, topic }),
    initialCount: 1,
    startWithAnswer: false,
    saveQuiz: vi.fn(async (_quiz: Question, _choice: number | null, _at: number) => 2),
    askFollowup: vi.fn(async (_topicId: string, _answer: string) => null),
    saveCard: vi.fn(async (_card: object) => 2),
    finish: vi.fn(),
    openMenu: vi.fn(),
    redraw: () => app.frame.redraw(),
  };
  const app = createTestApp({ ...createPracticeScreen(options), columns, rows });
  return { app, options, quiz, nextQuiz, screen: () => app.screen().join('\n') };
}

describe('terminal practice screen', () => {
  it('selects a choice with a click, grades from the footer, and opens the diagram the same way', async () => {
    const { app, screen, options, quiz } = setup();
    const second = app.find(quiz.choices[1]!)!;
    // Moving the pointer over a choice highlights it the same way the arrow keys do.
    app.input(`\x1b[<35;${second.x + 1};${second.y + 1}M`);
    expect(screen()).toContain(`▸ 2   ${quiz.choices[1]}`);
    app.press('up');
    expect(screen()).toContain(`▸ 1   ${quiz.choices[0]}`);
    app.click(second.x, second.y);
    expect(screen()).toContain(`▸ 2   ${quiz.choices[1]}`);
    // Selecting is not grading.
    expect(options.saveQuiz).not.toHaveBeenCalled();
    const first = app.find(quiz.choices[0]!)!;
    app.click(first.x, first.y);
    const grade = app.find('Enter 채점')!;
    app.input(`\x1b[<35;${grade.x + 1};${grade.y + 1}M`);
    expect(app.cell(grade.x, grade.y).inverse).toBe(true);
    expect(options.saveQuiz).not.toHaveBeenCalled();
    app.click(grade.x, grade.y);
    await vi.waitFor(() => expect(screen()).toContain('P 원리 그림'));
    expect(options.saveQuiz).toHaveBeenCalledWith(quiz, 0, expect.any(Number));
    const diagram = app.find('P 원리 그림')!;
    app.click(diagram.x, diagram.y);
    expect(screen()).toContain('작업 큐의 우선순위');
    const lab = app.find('L 직접 실험')!;
    app.input(`\x1b[<35;${lab.x + 1};${lab.y + 1}M`);
    expect(app.cell(lab.x, lab.y).inverse).toBe(true);
    expect(app.find('실험 시작')).toBeNull();
    app.click(lab.x, lab.y);
    expect(app.find('실험 시작')).not.toBeNull();
    expect(options.saveQuiz).toHaveBeenCalledOnce();
  });

  it('returns from a diagram to the saved result without another attempt', async () => {
    const { app, screen, options, nextQuiz } = setup();
    app.press('1');
    app.press('enter');
    await vi.waitFor(() => expect(screen()).toContain('P 원리 그림'));
    app.press('p');
    expect(screen()).toContain('작업 큐의 우선순위');
    expect(screen()).not.toContain('A D C E B');
    app.press('enter');
    expect(screen()).toContain('A D C E B');
    app.press('escape');
    expect(screen()).toContain('Enter 다음 문제');
    app.press('enter');
    expect(screen()).toContain(nextQuiz.title);
    expect(options.saveQuiz).toHaveBeenCalledOnce();
  });

  it('shows feedback immediately and advances the weekly route after a successful save', async () => {
    const { app, options, quiz, nextQuiz, screen } = setup();
    let accept!: (count: number) => void;
    options.saveQuiz.mockReturnValueOnce(
      new Promise(resolve => {
        accept = resolve;
      })
    );
    expect(screen()).toContain('이번 주 노선');
    app.press('enter');
    expect(options.saveQuiz).not.toHaveBeenCalled();
    app.press('down');
    app.press('enter');
    expect(options.saveQuiz).toHaveBeenCalledWith(quiz, 0, expect.any(Number));
    expect(screen()).toContain('정답이에요');
    expect(screen()).toContain('서버에 저장하는 중');
    expect(screen()).toContain('1/3 정거장');
    accept(2);
    await vi.waitFor(() => expect(screen()).toContain('학습 기록 저장 완료'));
    expect(screen()).toContain('2/3 정거장');
    expect(screen()).toContain('Enter 다음 문제');
    app.press('enter');
    expect(screen()).toContain(nextQuiz.title);
    expect(options.finish).not.toHaveBeenCalled();
    app.press('enter');
    expect(options.saveQuiz).toHaveBeenCalledOnce();
    app.press('2');
    app.press('enter');
    expect(options.saveQuiz).toHaveBeenLastCalledWith(nextQuiz, 1, expect.any(Number));
    await vi.waitFor(() => expect(screen()).toContain('학습 기록 저장 완료'));
    app.press('escape');
    expect(options.finish).toHaveBeenCalledWith('학습 기록 저장 완료 · 이번 주 2/3 정거장');
  });

  it('keeps the compact view navigable and retries the same review action', async () => {
    const { app, options, screen } = setup(40, 14);
    options.saveQuiz.mockRejectedValueOnce(new Error('offline'));
    expect(screen()).toContain('1/3');
    expect(screen()).not.toContain('이번 주 노선');
    expect(screen()).toContain('PgUp/PgDn');
    app.press('pagedown');
    app.press('2');
    expect(screen()).toContain('아니야');
    app.press('?');
    await vi.waitFor(() => expect(screen()).toContain('R 재시도'));
    app.press('r');
    await vi.waitFor(() => expect(screen()).toContain('2/3'));
    expect(options.saveQuiz.mock.calls[1]).toEqual(options.saveQuiz.mock.calls[0]);
    expect(options.saveQuiz.mock.calls[0]?.[1]).toBeNull();
  });

  it('wraps quiz and answer hints without hiding keys at 28 columns', () => {
    const { app, screen } = setup(28, 14);
    for (const hint of [
      'Ctrl+G 메뉴',
      '↑/↓ 이동',
      '1–2 선택',
      'Enter 채점',
      '? 복습',
      'Tab 면접 답변',
      'PgUp/PgDn 본문 이동',
      'Esc 종료',
    ])
      expect(screen()).toContain(hint);
    app.press('tab');
    for (const hint of ['Enter 꼬리질문', 'Shift+Enter 줄바꿈', 'PgUp/PgDn 본문 이동', 'Esc 퀴즈'])
      expect(screen()).toContain(hint);
    app.type('답변');
    expect(screen()).toContain('답변');
    app.press('escape');
    expect(screen()).toContain('Enter 채점');
  });

  it('opens the workspace menu from the quiz without submitting an answer', () => {
    const { app, screen, options } = setup();
    expect(screen()).toContain('Ctrl+G 메뉴');
    app.press('ctrl+g');
    expect(options.openMenu).toHaveBeenCalledOnce();
    expect(options.saveQuiz).not.toHaveBeenCalled();
  });

  it('allows interrupting a pending request and sends an expired session back to login', async () => {
    const stopped = setup();
    stopped.options.saveQuiz.mockReturnValueOnce(new Promise(() => {}));
    stopped.app.press('?');
    stopped.app.press('ctrl+c');
    expect(stopped.options.finish).toHaveBeenCalledOnce();

    const expired = setup();
    expired.options.saveQuiz.mockRejectedValueOnce(new TerminalSessionExpired('다시 로그인해 주세요.'));
    expired.app.press('?');
    await vi.waitFor(() => expect(expired.screen()).toContain('다시 로그인해 주세요.'));
    expect(expired.screen()).not.toContain('R 재시도');
    expired.app.press('r');
    expect(expired.options.saveQuiz).toHaveBeenCalledOnce();
  });

  it('opens a multiline answer from the quiz, then saves the fallback follow-up card', async () => {
    const { app, options, screen } = setup(72, 22);
    app.press('tab');
    expect(screen()).toContain('출력 순서를 설명해 주세요.');
    app.type('동기 실행');
    app.press('escape');
    expect(screen()).toContain('채점');
    app.press('tab');
    expect(screen()).toContain('동기 실행');
    app.press('shift+enter');
    app.type('이후 마이크로태스크');
    app.press('enter');
    expect(options.askFollowup).toHaveBeenCalledWith('event-loop', '동기 실행\n이후 마이크로태스크');
    await vi.waitFor(() => expect(screen()).toContain('준비해 둔 꼬리질문'));
    app.type('타이머는 나중에 실행돼요.');
    app.press('enter');
    await vi.waitFor(() => expect(screen()).toContain('답변 카드 저장 완료'));
    expect(options.saveCard).toHaveBeenCalledWith(
      expect.objectContaining({ answer: '동기 실행\n이후 마이크로태스크', reply: '타이머는 나중에 실행돼요.' })
    );
  });
});

it('opens both the guide and lab from quiz feedback with a Korean layout', async () => {
  const { app, options } = setup();
  app.press('1');
  app.press('enter');
  await vi.waitFor(() => expect(app.find('P 원리 그림')).not.toBeNull());
  app.input('ㅔ');
  expect(app.find('L 직접 실험')).not.toBeNull();
  expect(app.find('Enter 이유 확인')).not.toBeNull();
  app.input('ㅣ');
  expect(app.find('Enter 실험 시작')).not.toBeNull();
  app.press('escape');
  app.press('escape');
  app.input('ㅣ');
  expect(app.find('Enter 실험 시작')).not.toBeNull();
  expect(options.saveQuiz).toHaveBeenCalledOnce();
});
