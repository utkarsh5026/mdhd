import { create } from 'zustand';

import { parseStoredThemeMode, THEME_CHROME_COLOR, type ThemeMode } from '@/theme/themes';

const STORAGE_KEY = 'theme-mode';
/** Where releases before Bookshelf kept their palette object. Read once, never written. */
const LEGACY_STORAGE_KEY = 'theme';

interface ThemeState {
  /** The active look. Persisted to `localStorage` under `"theme-mode"`. */
  mode: ThemeMode;
  /** Activates a mode, repaints the document, and remembers the choice. */
  setMode: (mode: ThemeMode) => void;
}

/** Saved choice, then whatever an older release saved, then the device's own preference. */
function loadInitialMode(): ThemeMode {
  if (typeof window === 'undefined') return 'day';

  return (
    parseStoredThemeMode(localStorage.getItem(STORAGE_KEY)) ??
    parseStoredThemeMode(localStorage.getItem(LEGACY_STORAGE_KEY)) ??
    (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'night' : 'day')
  );
}

/** Switches the document over. All colours follow from the root class via `index.css`. */
function paintDocument(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;

  document.documentElement.classList.toggle('dark', mode === 'night');
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_CHROME_COLOR[mode]);
}

const initialMode = loadInitialMode();

// Painted at import rather than in an effect, so the first frame React draws is
// already in the right mode.
paintDocument(initialMode);

/** Holds the Day/Night choice. Prefer {@link useThemeMode} over reading this directly. */
export const useThemeStore = create<ThemeState>((set) => ({
  mode: initialMode,

  setMode: (mode) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode }));
    paintDocument(mode);
    set({ mode });
  },
}));

/** The active mode, which doubles as the code-highlighting theme key for on-page code. */
export const useThemeMode = (): ThemeMode => useThemeStore((state) => state.mode);
