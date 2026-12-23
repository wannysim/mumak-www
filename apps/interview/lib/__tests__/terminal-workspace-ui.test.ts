import { createTestApp } from 'tui';
import { describe, expect, it, vi } from 'vitest';

import { createTerminalDocument, createTerminalPicker, createTerminalSearch } from '../terminal-workspace-ui';

describe('terminal keyboard hints', () => {
  it('shows how to open and leave a narrow menu, and acts on the displayed keys', () => {
    const choose = vi.fn();
    const app = createTestApp({
      ...createTerminalPicker(
        '다음 정거장 / 메뉴',
        [
          { value: 'quiz', label: '오늘의 퀴즈' },
          { value: 'library', label: '문제 검색과 탐색' },
          { value: 'notes', label: '내 이야기' },
        ],
        choose,
        '종료'
      ),
      columns: 28,
      rows: 14,
    });
    let screen = app.screen().join('\n');
    expect(screen).toContain('↑/↓ 이동');
    expect(screen).toContain('Enter 열기');
    expect(screen).toContain('Esc 종료');
    app.resize(50, 18);
    screen = app.screen().join('\n');
    expect(screen).toContain('Enter 열기');
    app.press('down');
    app.press('enter');
    expect(choose).toHaveBeenCalledWith('library');
    app.press('escape');
    expect(choose).toHaveBeenLastCalledWith(null);
  });

  it('keeps save, scroll, and cancel visible together while editing at minimum size', () => {
    const finish = vi.fn();
    const app = createTestApp({
      ...createTerminalDocument('코드 초안', '문제 설명\n'.repeat(25), { value: '', maxLength: 100 }, finish),
      columns: 28,
      rows: 14,
    });
    app.type('return 3;');
    app.press('pagedown');
    const screen = app.screen().join('\n');
    expect(screen).toContain('return 3;');
    expect(screen).toContain('Ctrl+S 저장');
    expect(screen).toContain('PgUp/PgDn 설명 이동');
    expect(screen).toContain('Esc 취소');
    app.press('ctrl+s');
    expect(finish).toHaveBeenCalledWith('return 3;');
  });

  it('shows search and cancel, and allows clearing a previous query', () => {
    const finish = vi.fn();
    const app = createTestApp({
      ...createTerminalSearch('검색', finish),
      columns: 28,
      rows: 14,
    });
    expect(app.screen().join('\n')).toContain('Enter 검색');
    app.press('end');
    app.press('backspace');
    app.press('backspace');
    app.press('enter');
    expect(finish).toHaveBeenCalledWith('');
  });
});

it('submits the current draft and search query from the hovered footer only on click', () => {
  const finish = vi.fn();
  const doc = createTestApp({
    ...createTerminalDocument('메모', '첫 줄\n' + '설명\n'.repeat(20), { value: '', maxLength: 80 }, finish),
    columns: 32,
    rows: 16,
  });
  doc.type('test');
  const down = doc.find('PgDn')!;
  doc.click(down.x, down.y);
  expect(doc.find('첫 줄')).toBeNull();
  const save = doc.find('저장')!;
  doc.input(`\x1b[<35;${save.x + 1};${save.y + 1}M`);
  expect(doc.cell(save.x, save.y).inverse).toBe(true);
  expect(finish).not.toHaveBeenCalled();
  doc.click(save.x, save.y);
  expect(finish).toHaveBeenCalledExactlyOnceWith('test');
  const search = createTestApp({ ...createTerminalSearch('', finish), columns: 32, rows: 16 });
  search.type('react');
  const submit = search.find('Enter 검색')!;
  search.click(submit.x, submit.y);
  expect(finish).toHaveBeenLastCalledWith('react');
});
