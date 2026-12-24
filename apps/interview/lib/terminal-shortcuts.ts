import type { Key } from 'tui';

// Normalize individual jamo, not whole rows (neighbouring jamo can compose into syllables).
const letters = new Map<string, string>();
for (const [korean, latin] of [
  ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'qwertyuiop'],
  ['ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'asdfghjkl'],
  ['ㅋㅌㅊㅍㅠㅜㅡ', 'zxcvbnm'],
  ['ㅃㅉㄸㄲㅆㅒㅖ', 'qwertop'],
] as const) {
  for (const [i, jamo] of [...korean].entries()) letters.set(jamo.normalize('NFKC'), latin[i]!);
}

// Only use this copy for command matching. Editors receive the original event.
export function shortcutKey(key: Key): Key {
  if (key.name !== 'char' || key.text.length !== 1) return key;
  const letter = letters.get(key.text.normalize('NFKC'));
  return letter ? { ...key, text: letter, base: letter } : key;
}
