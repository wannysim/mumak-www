import { matchesShortcut, paint, text, wrap, type AppOptions, type Frame } from 'tui';

import { principles } from '@/lib/principles';
import { drawTerminalHints, type TerminalHint } from '@/lib/terminal-hints';
import { createTerminalLab } from '@/lib/terminal-lab';
import { terminalPalette, terminalTheme } from '@/lib/terminal-theme';

export function createPrincipleGuide(exerciseId: string, close: (interrupted: boolean) => void) {
  let lesson = principles.get(exerciseId)!;
  let lab: ReturnType<typeof createTerminalLab> | undefined;
  let revealed = false;
  let offset = 0;
  let limit = 0;

  function view(frame: Frame) {
    if (lab) return lab.view(frame);
    paint(frame, frame.rect, { bg: terminalPalette.background, fg: terminalPalette.text });
    const hints: TerminalHint[] = [
      ['Enter', revealed ? '이유 접기' : '이유 확인'],
      ['L', '직접 실험'],
      ['↑/↓', '스크롤'],
    ];
    if (lesson.previous) hints.push(['←', '이전 원리']);
    if (lesson.next) hints.push(['→', '다음 원리']);
    hints.push(['Esc', '뒤로']);
    const footer = drawTerminalHints(frame, hints, 2);
    const width = Math.max(1, frame.rect.columns - 4);
    const lines = [
      [lesson.chapter + ' · ' + lesson.position + '/' + lesson.total, frame.theme.muted],
      [lesson.title, frame.theme.primary],
      ...lesson.steps.map(
        ({ label, state }, index) => [`${index ? '↓' : '○'} ${label}  │  ${state}`, frame.theme.highlight] as const
      ),
      [lesson.rule, frame.theme.heading],
      ['', frame.theme.muted],
      [lesson.prompt, frame.theme.primary],
      [revealed ? lesson.answer : '먼저 결과를 예측해 보세요.', frame.theme.heading],
    ] as const;
    const rows = lines.flatMap(([value, style]) => (value ? wrap(value, width) : ['']).map(part => ({ part, style })));
    const page = Math.max(1, footer - 1);
    limit = Math.max(0, rows.length - page);
    offset = Math.min(offset, limit);
    rows.slice(offset, offset + page).forEach(({ part, style }, index) => text(frame, 2, index + 1, part, style));
  }
  const keys: NonNullable<AppOptions['keys']> = (key, frame) => {
    if (lab) return lab.keys(key, frame);
    if (matchesShortcut(key, 'l'))
      lab = createTerminalLab(lesson.id, interrupted => {
        lab = undefined;
        if (interrupted) close(true);
      });
    else if (matchesShortcut(key, 'ctrl+c')) close(true);
    else if (key.name === 'escape') close(false);
    else if (key.name === 'enter') {
      revealed = !revealed;
      offset = revealed ? Infinity : 0;
    } else if (key.name === 'up' || key.name === 'down') {
      offset = Math.max(0, Math.min(limit, offset + (key.name === 'up' ? -1 : 1)));
    } else if (key.mouse?.action === 'scroll-up' || key.mouse?.action === 'scroll-down') {
      offset = Math.max(0, Math.min(limit, offset + (key.mouse.action === 'scroll-up' ? -3 : 3)));
    } else if (key.name === 'left' || key.name === 'right') {
      const id = key.name === 'left' ? lesson.previous : lesson.next;
      if (id) {
        lesson = principles.get(id)!;
        revealed = false;
        offset = 0;
      }
    } else return false;
    return true;
  };
  return { view, keys, theme: terminalTheme, mouse: true };
}
