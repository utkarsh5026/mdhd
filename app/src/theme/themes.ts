import { tryCatch } from '@/utils/error';

/** The two looks MDHD ships. Their colours live in `index.css`, keyed off the root `dark` class. */
export type ThemeMode = 'day' | 'night';

/** Browser-chrome colour (`<meta name="theme-color">`) for each mode — matches `--desk`. */
export const THEME_CHROME_COLOR: Record<ThemeMode, string> = {
  day: '#ffc145',
  night: '#242427',
};

/**
 * Reads a theme mode out of anything that was ever persisted as "the theme".
 *
 * Releases before Bookshelf stored a whole palette object chosen from a
 * catalogue of about eighty. None of those exist any more, but each carried an
 * `isDark` flag, so a reader who lived in a dark theme lands in Night rather
 * than being dazzled by Day.
 *
 * @param value - Parsed value of unknown shape and vintage.
 * @returns The matching mode, or `null` when the value says nothing useful.
 */
export function parseThemeMode(value: unknown): ThemeMode | null {
  if (typeof value !== 'object' || value === null) return null;

  const { mode, isDark } = value as { mode?: unknown; isDark?: unknown };
  if (mode === 'day' || mode === 'night') return mode;
  if (typeof isDark === 'boolean') return isDark ? 'night' : 'day';
  return null;
}

/** Same as {@link parseThemeMode}, starting from a raw `localStorage` string. */
export function parseStoredThemeMode(raw: string | null): ThemeMode | null {
  if (!raw) return null;
  return parseThemeMode(tryCatch<unknown>(() => JSON.parse(raw), null));
}
