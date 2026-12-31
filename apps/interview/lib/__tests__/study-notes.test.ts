import { runInNewContext } from 'node:vm';
import type { AppOptions, createTestApp } from 'tui';
import { expect, it, vi } from 'vitest';

import { studyNotes } from '../study-notes';
import { runStudyNotes } from '../terminal-workspace';

const { screens } = vi.hoisted(() => ({ screens: [] as ReturnType<typeof createTestApp>[] }));

vi.mock('tui', async original => {
  const actual = await original<typeof import('tui')>();
  return {
    ...actual,
    runApp(options: AppOptions) {
      screens.push(actual.createTestApp({ ...options, columns: 60, rows: 20 }));
      return { stop: () => {} };
    },
  };
});

const section = (title: string) => studyNotes[0]!.sections.find(item => item.title.startsWith(title))!;

it('lists the order that the walkthrough code really prints', async () => {
  const { title, code, rows } = section('손으로 따라가기');
  const printed: string[] = [];
  await new Promise<void>(done => {
    runInNewContext(code!, {
      console: { log: (value: string) => printed.push(value) },
      setTimeout: (callback: () => void) =>
        setTimeout(() => {
          callback();
          done();
        }, 0),
    });
  });
  expect(title).toContain(printed.join(' '));
  expect(rows!.map(([step]) => step).join(' ')).toBe(printed.join(' '));
});

it('lists the seconds that each concurrency snippet really takes', async () => {
  const { title, code } = section('몇 초 걸릴까');
  vi.useFakeTimers();
  try {
    const wait = (seconds: number) => () => new Promise<void>(done => setTimeout(done, seconds * 1000));
    const taken: string[] = [];
    for (const snippet of code!.split('\n\n')) {
      const start = Date.now();
      const run = runInNewContext(`(async () => {${snippet}\n})()`, {
        getUser: wait(1),
        getPosts: wait(2),
      }) as Promise<void>;
      const finished = run.then(() => taken.push(`${(Date.now() - start) / 1000}초`));
      await vi.runAllTimersAsync();
      await finished;
    }
    expect(title).toBe(`몇 초 걸릴까 · ${taken.join(' ')}`);
  } finally {
    vi.useRealTimers();
  }
});

it('opens a note from the list, keeps code indentation, scrolls to the end and goes back', async () => {
  const finished = runStudyNotes();
  const press = async (key: string) => {
    const before = screens.length;
    screens.at(-1)!.press(key);
    await vi.waitFor(() => expect(screens.length).toBeGreaterThan(before));
  };
  const shown = () => screens.at(-1)!.screen().join('\n');
  expect(shown()).toContain('async/await 한 장 정리');
  await press('enter');
  expect(shown()).toContain(studyNotes[0]!.sections[0]!.title);
  const pages = [shown()];
  for (let i = 0; i < 20; i += 1) {
    screens.at(-1)!.press('pagedown');
    pages.push(shown());
  }
  expect(pages.join('\n')).toMatch(/^ {4}await pay\(\);/m);
  expect(pages.at(-1)).toContain('계속 진행됩니다.');
  await press('escape');
  screens.at(-1)!.press('escape');
  await finished;
});
