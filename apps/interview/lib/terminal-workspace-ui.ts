import { stripVTControlCharacters } from 'node:util';
import { Input, Listbox, matchesShortcut, paint, text, Textarea, truncate, wrap, type AppOptions } from 'tui';

import { createTerminalPointer, drawTerminalHints } from '@/lib/terminal-hints';
import { shortcutKey } from '@/lib/terminal-shortcuts';
import { terminalPalette, terminalTheme } from '@/lib/terminal-theme';

type Item = { value: string; label: string };
type Field = { value: string; maxLength: number };
type Finish = (value: string | null, interrupted?: boolean) => void;

export function safeTerminalText(value: string) {
  return stripVTControlCharacters(value).replace(/\p{Cc}/gu, char => (char === '\n' ? '\n' : ' '));
}

export function createTerminalPicker(message: string, items: Item[], finish: Finish, escapeLabel = '뒤로'): AppOptions {
  // One highlight, moved by the arrow keys or by the pointer, and drawn the same way for both.
  let highlighted = items[0]?.value ?? '';
  let offset = 0;
  const pointer = createTerminalPointer();
  let pointerMoved = false;
  return {
    theme: terminalTheme,
    // Pointer moves too, so the row under the pointer takes the highlight.
    mouse: true,
    view(frame) {
      paint(frame, frame.rect, { bg: terminalPalette.background, fg: terminalPalette.text });
      const columns = Math.max(1, frame.rect.columns - 4);
      text(frame, 2, 1, truncate(safeTerminalText(message), columns), frame.theme.primary);
      const footer = drawTerminalHints(
        frame,
        [
          ['↑/↓', '이동'],
          ['Enter', '열기'],
          ['Esc', escapeLabel],
        ],
        2,
        pointer
      );
      const { x, y } = frame.pointer;
      const hovered = pointerMoved && y >= 3 && y < footer && x >= 2 && x < 2 + columns && items[offset + y - 3];
      pointerMoved = false;
      if (hovered) highlighted = hovered.value;
      Listbox.Root(
        frame,
        {
          items: items.map(item => ({ ...item, label: `${item.value === highlighted ? '▸' : ' '} ${item.label}` })),
          highlighted,
          onHighlight: value => {
            highlighted = value;
          },
          onValueChange: value => finish(value),
          autoFocus: true,
        },
        root => {
          Listbox.Content(root, { x: 2, y: 3, columns, rows: Math.max(1, footer - 3) });
          offset = root.state.offset;
        }
      );
    },
    keys(key) {
      const shortcut = shortcutKey(key);
      const hit = pointer.read(key);
      if (matchesShortcut(shortcut, 'ctrl+c')) finish(null, true);
      else if (key.name === 'escape' || hit === 'Esc') finish(null);
      else if (hit === 'Enter' && highlighted) finish(highlighted);
      else if (hit === '↑' || hit === '↓') {
        const index = items.findIndex(item => item.value === highlighted);
        highlighted = items[index + (hit === '↑' ? -1 : 1)]?.value ?? highlighted;
      } else if (key.mouse?.action === 'move') pointerMoved = true;
      else return false;
      return true;
    },
  };
}

export function createTerminalDocument(
  title: string,
  body: string,
  field: Field | undefined,
  finish: Finish
): AppOptions {
  const pointer = createTerminalPointer();
  let draft = field?.value ?? '';
  let offset = 0;
  let limit = 0;
  let page = 1;
  return {
    theme: terminalTheme,
    mouse: true,
    view(frame) {
      paint(frame, frame.rect, { bg: terminalPalette.background, fg: terminalPalette.text });
      const { columns, rows } = frame.rect;
      const width = Math.max(1, columns - 4);
      text(frame, 2, 1, truncate(safeTerminalText(title), width), frame.theme.primary);
      if (rows < 14 || columns < 28) {
        text(frame, 2, 3, '창을 28×14 이상으로 넓혀 주세요.', frame.theme.muted);
        drawTerminalHints(frame, [['Esc', '뒤로']], 2, pointer);
        return;
      }
      const footer = drawTerminalHints(
        frame,
        field
          ? [
              ['Ctrl+S', '저장'],
              ['PgUp/PgDn', '설명 이동'],
              ['Esc', '취소'],
            ]
          : [
              ['↑/↓', '스크롤'],
              ['PgUp/PgDn', '페이지'],
              ['Esc', '뒤로'],
            ],
        2,
        pointer
      );
      const editRows = field ? Math.max(2, Math.floor((footer - 4) * 0.62)) : 0;
      page = Math.max(1, footer - 3 - (editRows ? editRows + 1 : 0));
      const lines = safeTerminalText(body)
        .split('\n')
        .flatMap(line => (line ? wrap(line, width) : ['']));
      limit = Math.max(0, lines.length - page);
      offset = Math.min(offset, limit);
      lines.slice(offset, offset + page).forEach((line, index) => text(frame, 2, index + 3, line, frame.theme.heading));
      if (field) {
        Textarea.Root(
          frame,
          {
            value: draft,
            onValueChange: value => {
              draft = value;
            },
            maxLength: field.maxLength,
            autoFocus: true,
          },
          root => Textarea.Field(root, { x: 2, y: footer - editRows, columns: width, rows: editRows })
        );
      }
    },
    keys(key, frame) {
      const shortcut = shortcutKey(key);
      const hit = pointer.read(key);
      if (key.mouse?.action === 'move') return true;
      const name = hit ? { Esc: 'escape', PgUp: 'pageup', PgDn: 'pagedown', '↑': 'up', '↓': 'down' }[hit] : key.name;
      if (matchesShortcut(shortcut, 'ctrl+c')) finish(null, true);
      else if (name === 'escape' || (!field && name === 'enter')) finish(null);
      else if (frame.rect.rows < 14 || frame.rect.columns < 28) return false;
      else if (field && (hit === 'Ctrl+S' || matchesShortcut(shortcut, 'ctrl+s'))) finish(draft);
      else if (name === 'pageup' || name === 'pagedown') {
        offset = Math.max(0, Math.min(limit, offset + (name === 'pageup' ? -page : page)));
      } else if (!field && (name === 'up' || name === 'down')) {
        offset = Math.max(0, Math.min(limit, offset + (name === 'up' ? -1 : 1)));
      } else if (key.mouse?.action === 'scroll-up' || key.mouse?.action === 'scroll-down') {
        offset = Math.max(0, Math.min(limit, offset + (key.mouse.action === 'scroll-up' ? -3 : 3)));
      } else return false;
      return true;
    },
  };
}

export function createTerminalSearch(previous: string, finish: Finish): AppOptions {
  const pointer = createTerminalPointer();
  let draft = previous;
  return {
    theme: terminalTheme,
    mouse: true,
    view(frame) {
      paint(frame, frame.rect, { bg: terminalPalette.background, fg: terminalPalette.text });
      const columns = Math.max(1, frame.rect.columns - 4);
      text(frame, 2, 1, '문제 검색', frame.theme.primary);
      text(frame, 2, 3, truncate('비워서 제출하면 검색을 지워요.', columns), frame.theme.muted);
      Input.Root(
        frame,
        {
          value: draft,
          onValueChange: value => {
            draft = value;
          },
          maxLength: 100,
          autoFocus: true,
          onSubmit: value => finish(value.trim()),
        },
        root => Input.Field(root, { x: 2, y: 5, columns, rows: 1 })
      );
      drawTerminalHints(
        frame,
        [
          ['Enter', '검색'],
          ['Esc', '취소'],
        ],
        2,
        pointer
      );
    },
    keys(key) {
      const shortcut = shortcutKey(key);
      const hit = pointer.read(key);
      if (key.mouse?.action === 'move') return true;
      if (matchesShortcut(shortcut, 'ctrl+c')) finish(null, true);
      else if (key.name === 'escape' || hit === 'Esc') finish(null);
      else if (hit === 'Enter') finish(draft.trim());
      else return false;
      return true;
    },
  };
}
