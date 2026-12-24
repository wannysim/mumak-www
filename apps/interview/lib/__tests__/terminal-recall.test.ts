import { createTestApp, widthOf } from 'tui';
import { describe, expect, it, vi } from 'vitest';

import { chapters } from '../principles';
import { emptyProgress, recordRecall, type Progress } from '../progress';
import { createRecallScreen } from '../terminal-recall';
import { createTerminalPicker } from '../terminal-workspace-ui';

const lessons = chapters.flatMap(chapter => chapter.lessons);
const parts = ['1', '2', '3', '4'];
const [first, second] = lessons;

function setup(initial: Progress = emptyProgress(), columns = 80, rows = 24) {
  let progress = initial;
  const close = vi.fn();
  const save = vi.fn(async (id: string, correct: boolean, at: number) => {
    progress = recordRecall(progress, id, correct, at);
  });
  const app = createTestApp({
    ...createRecallScreen({ progress: () => progress, save, close, redraw: () => app.frame.redraw() }),
    columns,
    rows,
  });
  const screen = () => app.screen().join('\n');
  return { app, screen, save, close, recalls: () => progress.recalls ?? [] };
}

describe('terminal blank-page recall', () => {
  it('hides the diagram, gives step names only as a cue, and shows the states after the reveal', () => {
    const { app, screen } = setup();
    expect(screen()).toContain(first!.title);
    expect(screen()).toContain('1 / 3');
    for (const step of first!.steps) {
      expect(screen()).not.toContain(step.label);
      expect(screen()).not.toContain(step.state);
    }
    expect(screen()).not.toContain(first!.rule.slice(0, 12));

    app.press('h');
    expect(screen()).toContain(first!.steps[1]!.label);
    expect(screen()).not.toContain(first!.steps[0]!.state);
    expect(screen()).not.toContain('H 단계 이름만 보기');

    app.press('enter');
    expect(screen()).toContain('정본과 대조');
    expect(screen()).toContain(`${first!.steps[0]!.label}  │  ${first!.steps[0]!.state}`);
    expect(screen()).toContain(first!.rule.slice(0, 12));
    expect(screen()).toContain(first!.prompt);
    expect(screen()).not.toContain(first!.answer.slice(0, 8));
    app.press('r');
    expect(screen()).toContain(first!.answer.slice(0, 8));
  });

  it('records a miss for today, a full recall for tomorrow, and retries only the missed card', async () => {
    const { app, screen, save, recalls, close } = setup();
    app.press('enter');
    // Nothing is judged in advance, so pressing Enter again records nothing.
    expect(screen()).toContain('4 · 미표시');
    expect(screen()).toContain('Enter 4곳 더 표시해 주세요');
    expect(screen()).not.toContain('다시 만나요.');
    app.press('enter');
    expect(save).not.toHaveBeenCalled();
    for (const part of parts) app.press(part);
    expect(screen()).toContain('내일 다시 만나요.');
    app.press('2');
    expect(screen()).toContain('2 ✗ 놓침');
    expect(screen()).toContain('1 ✓ 떠올림');
    expect(screen()).toContain('오늘 다시 만나요.');
    app.press('2');
    expect(screen()).toContain('내일 다시 만나요.');
    app.press('2');
    expect(screen()).toContain('Enter 1곳 놓침 · 기록하고 다음');
    app.press('enter');
    await vi.waitFor(() => expect(screen()).toContain(second!.title));
    expect(save).toHaveBeenLastCalledWith(first!.id, false, expect.any(Number));
    expect(screen()).toContain('2 / 3');
    // The next card starts hidden again.
    expect(screen()).not.toContain(second!.steps[0]!.state);

    app.press('n');
    expect(screen()).toContain('4 ✗ 놓침');
    for (const part of parts) app.press(part);
    app.press('enter');
    await vi.waitFor(() => expect(screen()).toContain('3 / 3'));
    app.press('enter');
    for (const part of parts) app.press(part);
    app.press('enter');
    await vi.waitFor(() => expect(screen()).toContain('2장 떠올리고, 1장은 다시 만나요.'));
    expect(recalls().map(item => [item.id, item.correct])).toEqual([
      [first!.id, false],
      [second!.id, true],
      [lessons[2]!.id, true],
    ]);

    app.press('r');
    expect(screen()).toContain('1 / 1');
    expect(screen()).toContain(first!.title);
    app.press('enter');
    for (const part of parts) app.press(part);
    app.press('enter');
    await vi.waitFor(() => expect(screen()).toContain('1장 모두 떠올렸어요.'));
    app.press('enter');
    expect(close).toHaveBeenCalledWith(false);
  });

  it('takes a click on a part or on a footer hint as the same action as its key', async () => {
    const { app, screen, save } = setup();
    app.click(app.find('Enter 정본과 대조')!.x, app.find('Enter 정본과 대조')!.y);
    expect(screen()).toContain('정본과 대조');
    const third = app.find('3 · 미표시')!;
    app.click(third.x + 20, third.y);
    expect(screen()).toContain('3 ✓ 떠올림');
    app.click(third.x + 20, third.y);
    expect(screen()).toContain('3 ✗ 놓침');
    app.click(third.x, third.y);
    expect(screen()).toContain('3 ✓ 떠올림');
    for (const part of ['1', '2', '4']) app.press(part);
    const reason = app.find('R 이유 확인')!;
    app.click(reason.x, reason.y);
    expect(screen()).toContain('R 이유 접기');
    const next = app.find('Enter 다 떠올렸어요')!;
    app.click(next.x, next.y);
    await vi.waitFor(() => expect(screen()).toContain(second!.title));
    expect(save).toHaveBeenCalledWith(first!.id, true, expect.any(Number));
  });

  it('keeps the card and the marks when a save fails, and retries with the same timestamp', async () => {
    const { app, screen, save } = setup();
    save.mockRejectedValueOnce(new Error('네트워크와 주소를 확인해 주세요.'));
    app.press('enter');
    for (const part of [...parts, '1']) app.press(part);
    app.press('enter');
    await vi.waitFor(() => expect(screen()).toContain('저장하지 못했어요. 네트워크와 주소를 확인해 주세요.'));
    expect(screen()).toContain('1 ✗ 놓침');
    expect(screen()).toContain('1 / 3');
    app.press('enter');
    await vi.waitFor(() => expect(screen()).toContain(second!.title));
    expect(save.mock.calls[1]).toEqual(save.mock.calls[0]);
  });

  it('says when the next diagram returns once today is done, and fits a narrow terminal', () => {
    const at = Date.now();
    const done = lessons.reduce((progress, lesson) => recordRecall(progress, lesson.id, true, at), emptyProgress());
    const { app, screen, close } = setup(done, 40, 16);
    expect(screen()).toContain('오늘 볼 그림은 다 봤어요');
    expect(screen()).toContain('내일 돌아와요');
    app.press('escape');
    expect(close).toHaveBeenCalledWith(false);

    const narrow = setup(emptyProgress(), 40, 16);
    narrow.app.press('enter');
    expect(narrow.screen()).toContain('Esc 메뉴');
    expect(narrow.app.screen().every(row => widthOf(row) <= 40)).toBe(true);
    narrow.app.press('down');
    narrow.app.press('ctrl+c');
    expect(narrow.close).toHaveBeenCalledWith(true);
  });
});

it('starts on the first menu row and moves one highlight with the keys, the pointer or a click', () => {
  const finish = vi.fn();
  const app = createTestApp({
    ...createTerminalPicker(
      '메뉴',
      [
        { value: 'quiz', label: '오늘의 퀴즈' },
        { value: 'library', label: '문제 검색과 탐색' },
        { value: 'records', label: '기록' },
      ],
      finish
    ),
    columns: 60,
    rows: 20,
  });
  const marked = () => app.screen().filter(row => row.includes('▸'));
  expect(marked()).toEqual([expect.stringContaining('▸ 오늘의 퀴즈')]);
  const row = app.find('기록')!;
  app.input(`\x1b[<35;${row.x + 1};${row.y + 1}M`);
  expect(marked()).toEqual([expect.stringContaining('▸ 기록')]);
  // The hovered row carries the same style as the row the keys are on.
  expect(app.cell(row.x, row.y)).toMatchObject({ fg: '#75dfcd', bg: '#1a2a3d', bold: true });
  app.press('up');
  expect(marked()).toEqual([expect.stringContaining('▸ 문제 검색과 탐색')]);
  expect(finish).not.toHaveBeenCalled();
  app.click(row.x, row.y);
  expect(finish).toHaveBeenCalledWith('records');
});

it('does not toggle or save a recall on pointer movement', () => {
  const { app, save } = setup();
  app.press('enter');
  const row = app.find('1 · 미표시')!;
  app.input(`\x1b[<35;${row.x + 1};${row.y + 1}M`);
  expect(app.cell(row.x, row.y).inverse).toBe(true);
  expect(app.find('1 ✓ 떠올림')).toBeNull();
  app.click(row.x, row.y);
  expect(app.find('1 ✓ 떠올림')).not.toBeNull();
  for (const part of ['2', '3', '4']) app.press(part);
  const submit = app.find('다 떠올렸어요 · 다음')!;
  app.input(`\x1b[<35;${submit.x + 1};${submit.y + 1}M`);
  expect(app.cell(submit.x, submit.y).inverse).toBe(true);
  expect(save).not.toHaveBeenCalled();
});

it('accepts Korean equivalents of H, N and R during recall', () => {
  const { app, screen, save } = setup();
  app.input('ㅗ');
  expect(screen()).toContain(first!.steps[0]!.label);
  app.input('ㅜ');
  expect(screen()).toContain('1 ✗ 놓침');
  app.input('ㄱ');
  expect(screen()).toContain(first!.answer.slice(0, 8));
  expect(save).not.toHaveBeenCalled();
});
