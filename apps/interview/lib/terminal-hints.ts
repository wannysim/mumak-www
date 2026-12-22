import { text, widthOf, type Frame, type Key } from 'tui';

import { terminalPalette } from '@/lib/terminal-theme';

export type TerminalHint = readonly [key: string, action: string];
type Target = { key: string; x: number; y: number; width: number };

export const hoverStyle = { fg: terminalPalette.route, bg: terminalPalette.background, bold: true, inverse: true };

// Hit-test the last rendered frame. A stationary pointer must never override keyboard navigation.
export function createTerminalPointer() {
  const targets: Target[] = [];
  let hovered: Target | undefined;
  return {
    reset() {
      targets.length = 0;
    },
    register(key: string, x: number, y: number, width: number) {
      targets.push({ key, x, y, width });
      return hovered?.key === key && hovered.x === x && hovered.y === y;
    },
    read(key: Key) {
      const mouse = key.mouse;
      const click = mouse?.action === 'press' && mouse.button === 'left';
      const target =
        mouse && (click || mouse.action === 'move')
          ? targets.find(t => mouse.y === t.y && mouse.x >= t.x && mouse.x < t.x + t.width)
          : undefined;
      hovered = mouse?.action === 'move' ? target : undefined;
      return click ? target?.key : undefined;
    },
  };
}
export type TerminalPointer = ReturnType<typeof createTerminalPointer>;

export function drawTerminalHints(
  frame: Frame,
  hints: readonly TerminalHint[],
  inset: number,
  pointer?: TerminalPointer
) {
  pointer?.reset();
  const columns = Math.max(1, frame.rect.columns - 2 * inset);
  let row = 0;
  let x = 0;
  const placements = hints.map(([key, action]) => {
    const size = widthOf(key) + 1 + widthOf(action);
    if (x && x + size > columns) {
      row++;
      x = 0;
    }
    const placement = { key, action, row, x, size };
    x += size + 2;
    return placement;
  });
  const divider = frame.rect.rows - row - 2;
  text(frame, inset, divider, '─'.repeat(columns), frame.theme.border);
  for (const item of placements) {
    const y = divider + 1 + item.row;
    const x = inset + item.x;
    text(frame, x, y, item.key, frame.theme.primary);
    text(frame, x + widthOf(item.key) + 1, y, item.action, frame.theme.muted);
    if (!pointer) continue;
    // Paired navigation hints have two independent buttons. Numeric ranges describe keys only.
    if (item.key === '↑/↓' || item.key === 'PgUp/PgDn') {
      const [up, down] = item.key.split('/') as [string, string];
      if (pointer.register(up, x, y, widthOf(up))) text(frame, x, y, up, hoverStyle);
      const next = x + widthOf(up) + 1;
      if (pointer.register(down, next, y, widthOf(down))) text(frame, next, y, down, hoverStyle);
    } else if (!/^\d+[–-]\d+$/.test(item.key) && pointer.register(item.key, x, y, item.size)) {
      text(frame, x, y, item.key + ' ' + item.action, hoverStyle);
    }
  }
  return divider;
}
