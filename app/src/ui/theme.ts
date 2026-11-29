import { useColorScheme, type TextStyle } from 'react-native';
import type { FastStatus } from '../engine/schedule';

// Values and contrast ratios: docs/adr/0003-design-system-maison.md and the "Cherio Fasting" design system.
const light = {
  background: '#f7f5f0',
  surface: '#ffffff',
  text: '#1f2421',
  textMuted: '#5c635e',
  border: '#d9d6ce',
  borderStrong: '#8a8f8b',
  accent: '#2f6b4f',
  onAccent: '#ffffff',
  eating: '#9a5224',
  danger: '#b3261e',
  onDanger: '#ffffff',
  dangerSoft: '#fdecea',
  ramadan: '#8a6414',
  skipped: '#6e736f',
  onSkipped: '#ffffff',
  /** Dims the screen behind the menu. */
  scrim: 'rgba(0, 0, 0, 0.45)',
};

const dark: Colors = {
  background: '#121412',
  surface: '#1c1f1d',
  text: '#ecedea',
  textMuted: '#a3a9a4',
  border: '#3a3f3b',
  borderStrong: '#7a807b',
  accent: '#7fc29b',
  onAccent: '#0e1f16',
  eating: '#e8a372',
  danger: '#f2b8b5',
  onDanger: '#2b1210',
  dangerSoft: '#3a1d1b',
  ramadan: '#e0b85a',
  skipped: '#9aa09b',
  onSkipped: '#121412',
  scrim: 'rgba(0, 0, 0, 0.6)',
};

export type Colors = typeof light;

/** The colours of the current system theme (light or dark). */
export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light);

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32 } as const;
export const radius = { sm: 8, md: 12, pill: 999 } as const;
/** Minimum height of anything that can be pressed. */
export const touchMin = 48;

export const type = {
  counter: { fontSize: 64, lineHeight: 72, fontWeight: '300', fontVariant: ['tabular-nums'] },
  title: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  label: { fontSize: 18, lineHeight: 24, fontWeight: '500' },
  body: { fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  small: { fontSize: 14, lineHeight: 20 },
  /** Chevrons ‹ › of the month navigation. */
  icon: { fontSize: 28, lineHeight: 32 },
} satisfies Record<string, TextStyle>;

/** Fill and text colour of a day in the calendar, by the status of its Fast. */
export const statusColors = (c: Colors): Record<FastStatus, { fill: string; border: string; text: string }> => ({
  completed: { fill: c.accent, border: c.accent, text: c.onAccent },
  broken: { fill: c.danger, border: c.danger, text: c.onDanger },
  skipped: { fill: c.skipped, border: c.skipped, text: c.onSkipped },
  inProgress: { fill: 'transparent', border: c.accent, text: c.text },
  planned: { fill: 'transparent', border: c.border, text: c.textMuted },
});
