import { writeSync } from 'node:fs';
import { runApp, type AppOptions } from 'tui';

type Listener = (chunk: Uint8Array) => void;

/**
 * Some terminals send 0x08 for Backspace, or for Shift+Backspace. Since tui 0.5.1 that byte arrives as
 * Ctrl+H, which no field deletes with. Only a read made of nothing else is a key press; a paste is left alone.
 */
export function backspaceBytes(chunk: Uint8Array) {
  return chunk.length > 0 && chunk.every(byte => byte === 0x08) ? new Uint8Array(chunk.length).fill(0x7f) : chunk;
}

function terminalInput() {
  const listeners = new Map<Listener, Listener>();
  return {
    isTTY: process.stdin.isTTY,
    setRawMode: (mode: boolean) => process.stdin.setRawMode(mode),
    on(event: 'data', listener: Listener) {
      const wrapped = (chunk: Uint8Array) => listener(backspaceBytes(chunk));
      listeners.set(listener, wrapped);
      process.stdin.on(event, wrapped);
    },
    off(event: 'data', listener: Listener) {
      process.stdin.off(event, listeners.get(listener) ?? listener);
      listeners.delete(listener);
    },
    write: (bytes: string | Uint8Array) =>
      typeof bytes === 'string' ? writeSync(process.stdin.fd, bytes) : writeSync(process.stdin.fd, bytes),
    resume: () => process.stdin.resume(),
    pause: () => process.stdin.pause(),
  };
}

/** Every screen of the terminal practice starts here, so each field reads the same Backspace. */
export function runTerminalApp(options: AppOptions) {
  return runApp({ ...options, input: terminalInput() });
}
