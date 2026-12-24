import type { AppOptions, createTestApp } from 'tui';
import { describe, expect, it, vi } from 'vitest';

import { codeProblems, questions, topics } from '../curriculum';
import { filterExercises, filters } from '../exercise-filters';
import { emptyProgress, parseProgress, recordAttempt, reviewQueue, type Progress } from '../progress';
import { runTerminalCode } from '../terminal-code';
import { runTerminalWorkspace } from '../terminal-workspace';

const { added, screens } = vi.hoisted(() => ({
  screens: [] as ReturnType<typeof createTestApp>[],
  added: {
    id: 'fixture-tcp-handshake',
    topic: 'CS 기초',
    title: '연결을 여는 세 번의 인사',
    minutes: 3,
    prompt: 'TCP 연결을 열 때 주고받는 세그먼트의 순서는?',
    choices: ['SYN → ACK', 'SYN → SYN-ACK → ACK'],
    answer: 1,
    explanation: '양쪽이 서로의 시작 번호를 확인해야 해서 세 번이에요.',
  },
}));

// A set registered only in the question data, the way a new problem set would be added.
vi.mock('../questions/concepts', async original => {
  const actual = await original<typeof import('../questions/concepts')>();
  return { conceptQuestions: [...actual.conceptQuestions, added] };
});

vi.mock('../terminal-code', () => ({ runTerminalCode: vi.fn() }));

vi.mock('tui', async original => {
  const actual = await original<typeof import('tui')>();
  return {
    ...actual,
    runApp(options: AppOptions) {
      const app = actual.createTestApp({ ...options, columns: 100, rows: 200 });
      screens.push(app);
      return { stop: () => {} };
    },
  };
});

const shown = () => screens.at(-1)!.screen().join('\n');
/** Moves the picker highlight to the row with this label and opens it. */
async function open(label: string) {
  const app = screens.at(-1)!;
  const rows = app.screen();
  const target = rows.findIndex(row => row.includes(label));
  expect(target, `"${label}" is on screen`).toBeGreaterThan(-1);
  // The picker lists its items from the fourth row and starts on the first one.
  for (let row = 3; row < target; row += 1) app.press('down');
  const before = screens.length;
  app.press('enter');
  await vi.waitFor(() => expect(screens.length).toBeGreaterThan(before));
}

describe('a problem set added to the shared catalog', () => {
  it('becomes a topic and a filter without any per-surface registration', () => {
    expect(questions.at(-1)).toEqual(added);
    expect(topics.at(-1)).toBe('CS 기초');
    expect(filters).toEqual(['전체', ...topics, '코드 작성', '기업 공개 자료', '다시 보기']);
    expect(new Set(filters).size).toBe(filters.length);
    const only = filterExercises({ filter: 'CS 기초', category: '전체', difficulty: '전체', search: '' }, []);
    expect(only.visibleQuestions).toEqual([added]);
    expect(only.visibleCode).toEqual([]);
  });

  it('is recorded, restored from a backup and scheduled for spaced review like any other exercise', () => {
    const at = new Date(2026, 0, 5, 9).getTime();
    const progress = recordAttempt(emptyProgress(), added.id, true, at);
    expect(parseProgress(JSON.stringify(progress))).toEqual(progress);
    expect(reviewQueue(progress, at)).toEqual([]);
    expect(reviewQueue(progress, at + 86_400_000)).toEqual([added.id]);
  });

  it('can be found by topic and opened in the terminal', async () => {
    let progress: Progress = emptyProgress();
    const practice = vi.fn(async () => 'menu' as const);
    void runTerminalWorkspace({
      current: () => progress,
      refresh: async () => {},
      save: async change => {
        progress = change(progress);
      },
      practice,
      summarize: async () => '',
      cardsAvailable: () => false,
    });
    await open('문제 검색과 탐색');
    expect(shown()).toContain(`${added.title}  [CS 기초]`);
    await open('분류 바꾸기');
    await open('CS 기초');
    expect(shown()).toContain('문제 목록 / CS 기초');
    expect(shown()).not.toContain(questions[0]!.title);
    await open(added.title);
    expect(practice).toHaveBeenCalledWith({ quiz: added });
  });
});

it('lists a right answer as 맞힘, as 복습 once its review day arrives, and names attempts by result', async () => {
  const day = 86_400_000;
  const [due, fresh] = questions;
  const code = codeProblems[0]!;
  let progress: Progress = recordAttempt(
    recordAttempt(recordAttempt(emptyProgress(), due!.id, true, Date.now() - 2 * day), fresh!.id, true),
    code.id,
    true
  );
  // Not bookmarked: only the spaced schedule says the older answer is due again.
  expect(progress.review).toEqual([]);
  expect(reviewQueue(progress, Date.now())).toEqual([due!.id]);
  void runTerminalWorkspace({
    current: () => progress,
    refresh: async () => {},
    save: async change => {
      progress = change(progress);
    },
    practice: vi.fn(async () => 'menu' as const),
    summarize: async () => '',
    cardsAvailable: () => false,
  });
  await open('문제 검색과 탐색');
  expect(shown()).toContain(`${due!.title}  [복습]`);
  expect(shown()).toContain(`${fresh!.title}  [맞힘]`);
  expect(shown()).not.toContain('이해함');
  screens.at(-1)!.press('escape');
  await vi.waitFor(() => expect(shown()).toContain('기록'));
  await open('기록');
  await open('최근 풀이');
  expect(shown()).toContain(`맞힘   ${fresh!.title}`);
  expect(shown()).toContain(`통과   ${code.title}`);
  expect(shown()).not.toContain('이해함');
});

it('cancels the running trace by clicking the footer and returns to the test picker', async () => {
  vi.mocked(runTerminalCode).mockImplementationOnce(
    (_code, _tests, _trace, signal) =>
      new Promise(resolve => signal?.addEventListener('abort', () => resolve({ results: [] })))
  );
  void runTerminalWorkspace({
    current: emptyProgress,
    refresh: async () => {},
    save: async () => {},
    practice: async () => 'menu',
    summarize: async () => '',
    cardsAvailable: () => false,
  });
  await open('문제 검색과 탐색');
  await open(codeProblems[0]!.title);
  await open('실행 단계 따라가기');
  await open('초안 ·');
  const busy = screens.at(-1)!;
  const abort = vi.mocked(runTerminalCode).mock.calls[0]![3]!;
  const back = busy.find('Esc 뒤로')!;
  busy.input(`\x1b[<35;${back.x + 1};${back.y + 1}M`);
  expect(busy.cell(back.x, back.y).inverse).toBe(true);
  busy.press('enter');
  expect(abort.aborted).toBe(false);
  busy.click(back.x, back.y);
  expect(abort.aborted).toBe(true);
  await vi.waitFor(() => expect(shown()).toContain('자유 실험 · 임시 코드'));
  screens.at(-1)!.press('ctrl+c');
});
