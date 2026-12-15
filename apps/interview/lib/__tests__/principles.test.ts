import { createTestApp } from 'tui';
import { expect, it, vi } from 'vitest';

import { codeProblems, questions } from '../curriculum';
import { chapters, principles } from '../principles';
import { createPrincipleGuide } from '../terminal-principles';

it('covers every exercise exactly once and connects adjacent concepts within each chapter', () => {
  const ids = chapters.flatMap(chapter => chapter.lessons.map(lesson => lesson.id));
  expect(ids.toSorted()).toEqual([...questions, ...codeProblems].map(item => item.id).toSorted());
  for (const lesson of principles.values()) {
    expect(lesson.steps).toHaveLength(3);
    expect(lesson.steps.every(step => step.state && step.label)).toBe(true);
    if (lesson.next) expect(principles.get(lesson.next)?.previous).toBe(lesson.id);
  }
});

it('keeps the prediction hidden until requested and resets it on a narrow terminal', () => {
  const close = vi.fn();
  const app = createTestApp({ ...createPrincipleGuide('cart', close), columns: 32, rows: 16 });
  const screen = () => app.screen().join('\n');
  expect(screen()).toContain('Enter 이유 확인');
  expect(screen()).not.toContain('차액');
  app.press('enter');
  expect(screen()).toContain('차액');
  app.press('right');
  expect(screen()).toContain('탐색 비용');
  expect(screen()).toContain('Enter 이유 확인');
  app.press('left');
  expect(screen()).toContain('누적 합');
  app.press('escape');
  expect(close).toHaveBeenCalledWith(false);
});
