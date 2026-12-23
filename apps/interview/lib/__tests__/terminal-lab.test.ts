import { createTestApp } from 'tui';
import { it, expect, vi } from 'vitest';

import { createTerminalLab } from '../terminal-lab';
import { createLabBrowser } from '../terminal-lab-browser';

function open(id: string, columns = 96, rows = 24) {
  return createTestApp({ ...createTerminalLab(id, vi.fn()), columns, rows });
}

it('filters the lab browser and restores the query and selection after opening a lab', () => {
  const close = vi.fn();
  const app = createTestApp({ ...createLabBrowser(close), columns: 96, rows: 24 });
  app.type('react');
  expect(app.find('4 / 46')).not.toBeNull();
  expect(app.find('한 번 클릭한 뒤')).not.toBeNull();
  app.press('down');
  expect(app.find('마지막으로 보이는 검색 결과는?')).not.toBeNull();
  app.press('enter');
  expect(app.find('실험 시작')).not.toBeNull();
  app.press('escape');
  expect(app.find('▸ 검색 결과가')).not.toBeNull();
  expect(app.find('react')).not.toBeNull();
  app.type('zzz');
  expect(app.find('검색 결과가 없어요')).not.toBeNull();
  app.press('enter');
  expect(app.find('0 / 46')).not.toBeNull();
  app.press('escape');
  app.type('state-snapshot');
  const item = app.find('세 번 눌렀는데')!;
  app.click(item.x, item.y);
  expect(app.find('핸들러 코드')).not.toBeNull();
  expect(close).not.toHaveBeenCalled();
});

it('keeps the active call and its queue entry aligned as the terminal changes size', () => {
  const app = open('state-snapshot', 80, 24);
  for (let i = 0; i < 9; i++) app.press('enter');
  for (const [columns, rows] of [
    [80, 24],
    [96, 18],
    [120, 30],
  ] as const) {
    app.resize(columns, rows);
    const row = app.find('▸ 3  교체  3 → 3')!.y;
    expect(app.screen()[row]).toMatch(/▸.*setCount\(count \+ 3\).*│/);
    expect(app.find('핸들러 0 · 화면 0 · 큐 계산 3')).not.toBeNull();
  }
  app.press('left');
  expect(app.find('교체  3 → 3')).toBeNull();
  expect(app.find('▸ 2  누적  prev + 1 → 2')).not.toBeNull();
});

it('edits one React value at a time, keeps invalid edits local and runs a selected preset', () => {
  const app = open('state-snapshot');
  app.press('tab');
  app.press('down');
  app.press('enter');
  app.press('backspace');
  app.press('enter');
  expect(app.find('정수 하나')).not.toBeNull();
  app.press('5');
  app.press('enter');
  expect(app.find('useState(5)')).not.toBeNull();
  app.press('tab');
  app.press('down');
  app.press('down');
  app.press('enter');
  app.press('backspace');
  app.press('3');
  app.press('enter');
  app.press('p');
  expect(app.find('setCount(prev => prev + 3);')).not.toBeNull();
  expect(app.find('useState(5)')).not.toBeNull();
  app.press('b');
  app.press('escape');
  expect(app.find('useState(5)')).not.toBeNull();
  app.press('b');
  const option = app.find('5 → prev + 1 두 번')!;
  app.click(option.x, option.y);
  for (let i = 0; i < 10; i++) app.press('enter');
  expect(app.find('화면 0 → 7')).not.toBeNull();
});

it('updates the lanes and range markers in both directions', () => {
  const app = open('event-loop');
  for (let i = 0; i < 3; i++) app.press('enter');
  expect(app.find('▸ 마이크로태스크 C')).not.toBeNull();
  for (let i = 0; i < 3; i++) app.press('enter');
  expect(app.find('A → D → C')).not.toBeNull();
  app.press('left');
  expect(app.find('A → D → C')).toBeNull();
  expect(app.find('마이크로태스크 C')).not.toBeNull();
  const window = open('window-fixed');
  window.press('enter');
  window.press('enter');
  expect(window.find('[ 4] [-2]')).not.toBeNull();
  window.press('enter');
  expect(window.find('[ 4]')).toBeNull();
  expect(window.find('[-2]')).not.toBeNull();
});

it('jumps to a previous closure action without losing later steps', () => {
  const app = open('closures');
  for (let i = 0; i < 3; i++) app.press('enter');
  expect(app.find('read → value = 2')).not.toBeNull();
  const step = app.find('2  read')!;
  app.click(step.x, step.y);
  expect(app.find('2/4')).not.toBeNull();
  expect(app.find('read → value = 2')).toBeNull();
  app.press('enter');
  expect(app.find('read → value = 2')).not.toBeNull();
});

it('keeps the review in view when opening the answer and cancelling a note at 32×16', () => {
  const app = open('state-snapshot', 32, 16);
  for (let i = 0; i < 12; i++) app.press('enter');
  app.press('pagedown');
  app.press('pagedown');
  const button = app.find('답변 예시 확인')!;
  app.click(button.x, button.y);
  expect(app.find('5 → 6 → 7')).not.toBeNull();
  app.press('m');
  app.press('escape');
  expect(app.find('5 → 6 → 7')).not.toBeNull();
  app.press('a');
  expect(app.find('답변 예시 확인')).not.toBeNull();
  expect(app.find('5 → 6 → 7')).toBeNull();
});

it('aligns calls after wrapped calculations and avoids starting a render outside the input range', () => {
  const app = open('state-snapshot', 76, 24);
  app.press('i');
  app.press('ctrl+a');
  app.press('ctrl+k');
  app.type('5000 20 p20 p20 p20 p20');
  app.press('enter');
  for (let i = 0; i < 9; i++) app.press('enter');
  expect(app.screen()[app.find('▸  5')!.y]).toContain('▸ 3  누적');
  app.press('i');
  app.press('ctrl+a');
  app.press('ctrl+k');
  app.type('999999 1 p1');
  app.press('enter');
  for (let i = 0; i < 6; i++) app.press('enter');
  app.press('n');
  expect(app.find('화면 999999 → 1000000')).not.toBeNull();
  expect(app.find('count 입력 범위')).not.toBeNull();
});

it('compares example inputs directly before running and highlights the active range only', () => {
  const app = open('window-fixed');
  const other = app.find('2  4,-2,3,1 3')!;
  app.click(other.x, other.y);
  expect(app.find('▸ 2  4,-2,3,1 3')).not.toBeNull();
  app.press('1');
  expect(app.find('▸ 1  4,-2,3,1 2')).not.toBeNull();
  app.press('enter');
  const cell = app.find('[ 4]')!;
  expect(app.cell(cell.x, cell.y).bg).not.toBe(app.cell(cell.x + 6, cell.y).bg);
  app.press('enter');
  expect(app.cell(cell.x, cell.y).bg).toBe(app.cell(cell.x + 6, cell.y).bg);
});

function hover(app: ReturnType<typeof open>, label: string) {
  const point = app.find(label)!;
  app.input(`\x1b[<35;${point.x + 1};${point.y + 1}M`);
  return point;
}

it('previews hovered rows, keeps keyboard selection and ignores the preview pane', () => {
  const app = createTestApp({ ...createLabBrowser(vi.fn()), columns: 96, rows: 24 });
  const row = hover(app, '세 번 눌렀는데');
  expect(app.find('한 번 클릭한 뒤')).not.toBeNull();
  expect(app.find('▸ 세 번 눌렀는데')?.y).toBe(row.y);
  expect(app.find('실험 시작')).toBeNull();
  app.press('down');
  app.frame.redraw();
  expect(app.find('▸ 검색 결과가')).not.toBeNull();
  hover(app, '마지막으로 보이는 검색 결과는?');
  expect(app.find('▸ 검색 결과가')).not.toBeNull();
  const enter = hover(app, '실험 열기');
  expect(app.cell(enter.x, enter.y).inverse).toBe(true);
  app.click(enter.x, enter.y);
  expect(app.find('응답의 소유권')).not.toBeNull();
  app.press('escape');
  expect(app.find('▸ 검색 결과가')).not.toBeNull();
  expect(app.cell(enter.x, enter.y).inverse).toBe(false);
});

it('highlights only the hovered action, without editing or advancing until the click', () => {
  const app = open('state-snapshot');
  const button = hover(app, 'F  setCount(5)');
  expect(app.cell(button.x, button.y).inverse).toBe(true);
  expect(app.find('0/12')).not.toBeNull();
  const start = hover(app, 'Enter 실험 시작');
  expect(app.cell(button.x, button.y).inverse).toBe(false);
  expect(app.cell(start.x, start.y).inverse).toBe(true);
  expect(app.find('0/12')).not.toBeNull();
  app.click(button.x, button.y);
  expect(app.find('0/14')).not.toBeNull();
  app.press('enter');
  expect(app.find('1/14')).not.toBeNull();
  const prev = hover(app, '← 이전');
  expect(app.find('1/14')).not.toBeNull();
  app.click(prev.x, prev.y);
  expect(app.find('0/14')).not.toBeNull();
});

it.each([32, 96])('edits the two React fields independently by mouse at %i columns', columns => {
  const app = open('state-snapshot', columns, 16);
  const count = hover(app, '[count 0]');
  expect(app.cell(count.x, count.y).inverse).toBe(true);
  app.click(count.x, count.y);
  app.press('backspace');
  app.press('7');
  const apply = hover(app, '적용');
  expect(app.find('현재 count')).not.toBeNull();
  app.click(apply.x, apply.y);
  expect(app.find('[count 7]')).not.toBeNull();
  const delta = hover(app, '[증가량 +1]');
  app.click(delta.x, delta.y);
  app.press('backspace');
  app.press('3');
  const cancel = hover(app, '취소');
  app.click(cancel.x, cancel.y);
  expect(app.find('[증가량 +1]')).not.toBeNull();
  expect(app.find('[count 7]')).not.toBeNull();
});

it('rebuilds targets after scrolling or resizing and keeps menu hover separate from actions', () => {
  const app = open('state-snapshot', 32, 16);
  const down = hover(app, '↓ 이동');
  expect(app.find('한 번 클릭한 뒤')).not.toBeNull();
  app.click(down.x, down.y);
  expect(app.find('한 번 클릭한 뒤')).toBeNull();
  app.resize(96, 24);
  const menu = hover(app, 'Tab 조작');
  app.click(menu.x, menu.y);
  hover(app, '증가량 수정');
  expect(app.find('▸ 증가량 수정')).not.toBeNull();
  app.press('up');
  const enter = hover(app, 'Enter 열기');
  app.click(enter.x, enter.y);
  expect(app.find('초기 상태를 정해요.')).not.toBeNull();
});

it.each([32, 96])('changes examples with the arrow keys and runs the selected code at %i columns', columns => {
  const app = open('event-loop', columns, columns === 32 ? 16 : 24);
  expect(app.find('▸ 1  타이머와 Promise')).not.toBeNull();
  expect(app.find("console.log('A'); // 동기 출력")).not.toBeNull();
  app.press('down');
  expect(app.find('▸ 2  타이머 두 개')).not.toBeNull();
  expect(app.find('0/7')).not.toBeNull();
  app.press('down');
  expect(app.find('▸ 3  Promise 두 개와 타이머')).not.toBeNull();
  expect(app.find('0/9')).not.toBeNull();
  const up = app.find('↑/↓ 예제')!;
  app.click(up.x, up.y);
  expect(app.find('▸ 2  타이머 두 개')).not.toBeNull();
  if (columns === 32) {
    const pageDown = app.find('PgDn 스크롤')!;
    app.click(pageDown.x, pageDown.y);
    expect(app.find('예제 비교')).toBeNull();
    app.press('pageup');
    expect(app.find('▸ 2  타이머 두 개')).not.toBeNull();
  } else {
    expect(app.find("setTimeout(() => console.log('C'), 0);")).not.toBeNull();
    expect(app.find('Promise.resolve()')).toBeNull();
  }
  app.press('enter');
  app.press('up');
  expect(app.find('1/7')).not.toBeNull();
  for (let i = 0; i < 6; i++) app.press('enter');
  expect(app.find('A → D → B → C')).not.toBeNull();
});

it('highlights the original Promise and timer calls again as their callbacks run', () => {
  const app = open('event-loop');
  for (let i = 0; i < 6; i++) app.press('enter');
  expect(app.find("console.log('C'); // Promise 콜백 실행")).not.toBeNull();
  expect(app.find('▸ 3  Promise.resolve()')).not.toBeNull();
  app.press('enter');
  expect(app.find("console.log('B'); // 타이머 콜백 실행")).not.toBeNull();
  expect(app.find('▸ 2  setTimeout')).not.toBeNull();
  app.press('left');
  expect(app.find('▸ 3  Promise.resolve()')).not.toBeNull();
});

it('follows a clicked example and keeps the keyboard selection when scrolling help', () => {
  const app = open('window-fixed');
  const second = app.find('2  4,-2,3,1 3')!;
  app.click(second.x, second.y);
  app.press('up');
  expect(app.find('▸ 1  4,-2,3,1 2')).not.toBeNull();
  app.press('?');
  app.press('down');
  app.press('escape');
  expect(app.find('▸ 1  4,-2,3,1 2')).not.toBeNull();
});

it('keeps the event preview on complete statements when space is limited', () => {
  const app = createTestApp({ ...createLabBrowser(vi.fn()), columns: 76, rows: 17 });
  expect(app.find('Enter로 전체 코드 보기')).not.toBeNull();
  expect(app.find('Promise.resolve()')).toBeNull();
  app.press('enter');
  expect(app.find('Promise.resolve()')).not.toBeNull();
});

it.each([32, 96])('compares nested timers and Promises on a %i-column screen', columns => {
  const app = open('event-loop', columns, columns === 32 ? 16 : 32);
  for (let i = 0; i < 3; i++) app.press('down');
  expect(app.find('▸ 4  Promise 안의 타이머')).not.toBeNull();
  for (let i = 0; i < 6; i++) app.press('enter');
  expect(app.find('D → C')).toBeNull();
  app.press('enter');
  expect(app.find('D → C')).not.toBeNull();
  if (columns === 96) expect(app.find('▸ 4    setTimeout')).not.toBeNull();
  app.press('left');
  expect(app.find('D → C')).toBeNull();
  app.press('b');
  const next = app.find('타이머 안의 Promise')!;
  app.click(next.x, next.y);
  expect(app.find('▸ 5  타이머 안의 Promise')).not.toBeNull();
  for (let i = 0; i < 7; i++) app.press('enter');
  expect(app.find('▸ 마이크로태스크 C')).not.toBeNull();
  if (columns === 96) expect(app.find('▸ 4    Promise.resolve()')).not.toBeNull();
  app.press('enter');
  expect(app.find('A → E → B → C')).not.toBeNull();
  app.press('enter');
  if (columns === 96) expect(app.find('A → E → B → C → D')).not.toBeNull();
});
