import { matchesShortcut, paint, text, wrap, type AppOptions, type Frame } from 'tui';

import { principles } from '@/lib/principles';
import { drawTerminalHints, createTerminalPointer, type TerminalHint } from '@/lib/terminal-hints';
import { createTerminalLab } from '@/lib/terminal-lab';
import type { LabHistory } from '@/lib/terminal-lab-history';
import { shortcutKey } from '@/lib/terminal-shortcuts';
import { terminalPalette, terminalTheme } from '@/lib/terminal-theme';

export function createPrincipleGuide(exerciseId: string, close: (interrupted: boolean) => void, history?: LabHistory) {
  let lesson = principles.get(exerciseId)!;
  let lab: ReturnType<typeof createTerminalLab> | undefined;
  const pointer = createTerminalPointer();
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
    const footer = drawTerminalHints(frame, hints, 2, pointer);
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
    const shortcut = shortcutKey(key);
    const hit = pointer.read(key);
    if (key.mouse?.action === 'move') return true;
    const name = hit
      ? { Esc: 'escape', Enter: 'enter', '←': 'left', '→': 'right', '↑': 'up', '↓': 'down' }[hit]
      : key.name;
    if (hit === 'L' || matchesShortcut(shortcut, 'l'))
      lab = createTerminalLab(
        lesson.id,
        interrupted => {
          lab = undefined;
          if (interrupted) close(true);
        },
        history
      );
    else if (matchesShortcut(shortcut, 'ctrl+c')) close(true);
    else if (name === 'escape') close(false);
    else if (name === 'enter') {
      revealed = !revealed;
      offset = revealed ? Infinity : 0;
    } else if (name === 'up' || name === 'down') {
      offset = Math.max(0, Math.min(limit, offset + (name === 'up' ? -1 : 1)));
    } else if (key.mouse?.action === 'scroll-up' || key.mouse?.action === 'scroll-down') {
      offset = Math.max(0, Math.min(limit, offset + (key.mouse.action === 'scroll-up' ? -3 : 3)));
    } else if (name === 'left' || name === 'right') {
      const id = name === 'left' ? lesson.previous : lesson.next;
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
