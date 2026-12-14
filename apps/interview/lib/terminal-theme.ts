import { defaultTheme, type Theme } from 'tui';

export const terminalPalette = {
  background: '#101b2a',
  panel: '#1a2a3d',
  divider: '#3b536a',
  text: '#eff4f7',
  muted: '#a9bbc9',
  route: '#75dfcd',
  review: '#ffd08b',
} as const;

export const terminalTheme = {
  ...defaultTheme,
  primary: { fg: terminalPalette.route, bold: true },
  muted: { fg: terminalPalette.muted },
  heading: { fg: terminalPalette.text, bold: true },
  border: { fg: terminalPalette.divider },
  selected: { fg: terminalPalette.route, bold: true },
  highlight: { fg: terminalPalette.route, bg: terminalPalette.panel, bold: true },
  destructive: { fg: terminalPalette.review, bold: true },
  surface: { bg: terminalPalette.panel, fg: terminalPalette.text },
} satisfies Theme;
