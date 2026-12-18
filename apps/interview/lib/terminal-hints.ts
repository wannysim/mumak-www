import { text, widthOf, type Frame } from 'tui';

export type TerminalHint = readonly [key: string, action: string];
/** Where a hint was drawn, so a screen that captures the mouse can make it clickable. */
export type HintPlace = { key: string; x: number; y: number; width: number };

export function drawTerminalHints(frame: Frame, hints: readonly TerminalHint[], inset: number, places?: HintPlace[]) {
  const columns = Math.max(1, frame.rect.columns - 2 * inset);
  let row = 0;
  let x = 0;
  const placements = hints.map(([key, action]) => {
    const size = widthOf(key) + 1 + widthOf(action);
    if (x && x + size > columns) {
      row++;
      x = 0;
    }
    const placement = { key, action, row, x };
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
    places?.push({ key: item.key, x, y, width: widthOf(item.key) + 1 + widthOf(item.action) });
  }
  return divider;
}
