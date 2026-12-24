import { createTestApp } from 'tui';
import { expect, it } from 'vitest';

import { backspaceBytes } from '../terminal-input';
import { createTerminalSearch } from '../terminal-workspace-ui';

const bytes = (text: string) => new TextEncoder().encode(text);
const read = (text: string) => new TextDecoder().decode(backspaceBytes(bytes(text)));

it('deletes in a field with either byte a terminal sends for Backspace', () => {
  for (const key of ['\x7f', '\x08']) {
    const app = createTestApp({ ...createTerminalSearch('', () => {}), columns: 60, rows: 12 });
    app.type('react');
    app.input(read(key));
    expect(app.find('reac')).not.toBeNull();
    expect(app.find('react')).toBeNull();
  }
});

it('leaves typed text, pastes and other keys as they were', () => {
  expect(read('\x08\x08')).toBe('\x7f\x7f');
  for (const other of ['h', '한글', 'a\x08', '\x1b[200~a\x08b\x1b[201~', '\x03', '\x1b[A'])
    expect(read(other)).toBe(other);
});
