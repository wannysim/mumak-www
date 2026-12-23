import { createTestApp } from 'tui';
import { expect, it, vi } from 'vitest';

import { createTerminalLab } from '../terminal-lab';
import { createLabBrowser } from '../terminal-lab-browser';
import { shortcutKey } from '../terminal-shortcuts';
import { createTerminalDocument } from '../terminal-workspace-ui';

it('matches all two-set Korean key positions, including shifted and combining jamo', () => {
  const seen: string[] = [];
  const app = createTestApp({
    view() {},
    keys(key) {
      seen.push(shortcutKey(key).text);
      return true;
    },
  });
  for (const key of 'ㅁㅠㅊㅇㄷㄹㅎㅗㅑㅓㅏㅣㅡㅜㅐㅔㅂㄱㄴㅅㅕㅍㅈㅌㅛㅋ') app.input(key);
  expect(seen.join('')).toBe('abcdefghijklmnopqrstuvwxyz');
  seen.length = 0;
  for (const key of 'ㅃㅉㄸㄲㅆㅒㅖ마') app.input(key);
  expect(seen).toEqual(['q', 'w', 'e', 'r', 't', 'o', 'p', 'a', 'k']);
});

it('only toggles the example when ㅁ is used as a shortcut after the last step', () => {
  const app = createTestApp({ ...createTerminalLab('state-snapshot', vi.fn()), columns: 96, rows: 40 });
  for (let i = 0; i < 12; i++) app.press('enter');
  app.input('마');
  expect(app.find('5 → 6 → 7')).toBeNull();
  app.input('\x1b[200~ㅁ\x1b[201~');
  expect(app.find('5 → 6 → 7')).toBeNull();
  app.input('ㅁ');
  expect(app.find('5 → 6 → 7')).not.toBeNull();
  app.press('a');
  expect(app.find('5 → 6 → 7')).toBeNull();
  app.input('ㅡ');
  app.input('ㅁ');
  app.input('메모');
  app.press('ctrl+s');
  expect(app.find('ㅁ메모')).not.toBeNull();
});

it('handles Korean lab commands but leaves the prediction and search fields intact', () => {
  const app = createTestApp({ ...createLabBrowser(vi.fn()), columns: 96, rows: 30 });
  app.input('ㅁ');
  expect(app.find('› ㅁ')).not.toBeNull();
  app.press('escape');
  app.type('state-snapshot');
  app.press('enter');
  app.input('ㅌ');
  expect(app.find('0/4')).not.toBeNull();
  app.input('ㄹ');
  app.input('ㅔ');
  expect(app.find('0/8')).not.toBeNull();
  app.input('ㅎ');
  app.input('ㅁ');
  app.input('정답');
  app.press('enter');
  expect(app.find('내 예측   ㅁ정답')).not.toBeNull();
  app.input('ㄱ');
  expect(app.find('0/12')).not.toBeNull();
});

it('preserves jamo in a draft and handles Ctrl+ㄴ as Ctrl+S', () => {
  const save = vi.fn();
  const app = createTestApp({
    ...createTerminalDocument('코드 초안', '', { value: '', maxLength: 80 }, save),
    columns: 60,
    rows: 20,
  });
  app.input('ㅁ');
  app.input('ㄴ');
  app.input('한글');
  expect(save).not.toHaveBeenCalled();
  app.input(`\x1b[${'ㄴ'.charCodeAt(0)};5u`);
  expect(save).toHaveBeenCalledExactlyOnceWith('ㅁㄴ한글');
});

it('does not run plain lab actions with Ctrl or Alt held', () => {
  const close = vi.fn();
  const app = createTestApp({ ...createTerminalLab('state-snapshot', close), columns: 96, rows: 30 });
  app.press('enter');
  app.press('enter');
  for (const [letter, modifier] of [
    ['ㅌ', 5],
    ['ㄱ', 3],
    ['x', 5],
    ['r', 3],
  ] as const) {
    app.input(`\x1b[${letter.charCodeAt(0)};${modifier}u`);
    expect(app.find('2/12')).not.toBeNull();
  }
  app.input(`\x1b[${'ㅊ'.charCodeAt(0)};5u`);
  expect(close).toHaveBeenCalledExactlyOnceWith(true);
});
