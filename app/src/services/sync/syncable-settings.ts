import { useMarkdownStyleStore } from '@/components/features/markdown-style/store/markdown-style-store';
import { useCodeDisplaySettingsStore } from '@/components/features/settings/store/code-display-settings';
import { useReadingSettingsStore } from '@/components/features/settings/store/reading-settings-store';
import { useThemeStore } from '@/components/shared/theme/store/theme-store';
import { parseThemeMode } from '@/theme/themes';

export interface SyncableStore {
  /** The localStorage key used by this store. */
  key: string;
  /** Human-readable label shown in the sync preferences UI. */
  label: string;
  /** Read the current syncable value from the store. */
  read(): Record<string, unknown> | null;
  /** Write incoming server value into localStorage and rehydrate the Zustand store. */
  write(value: Record<string, unknown>): void;
}

/** Safely parse JSON from localStorage, returning null on failure. */
function readLocalStorage(key: string): Record<string, unknown> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * All user-preference stores that participate in cross-device settings sync.
 *
 * Each entry defines how to read the current value from localStorage and how
 * to write an incoming server value back — updating both localStorage and the
 * in-memory Zustand state so the UI reflects the change immediately.
 */
export const syncableStores: SyncableStore[] = [
  {
    key: 'reading-settings',
    label: 'Reading Settings',
    read: () => {
      const state = useReadingSettingsStore.getState();
      return state.settings as unknown as Record<string, unknown>;
    },
    write: (value) => {
      localStorage.setItem('reading-settings', JSON.stringify(value));
      useReadingSettingsStore.setState({ settings: value as never });
    },
  },

  {
    key: 'code-display-settings',
    label: 'Code Display',
    read: () => {
      const raw = readLocalStorage('code-display-settings');
      if (!raw?.state) return null;
      const inner = raw.state as Record<string, unknown>;
      return (inner.settings as Record<string, unknown>) ?? null;
    },
    write: (value) => {
      const wrapped = { state: { settings: value }, version: 0 };
      localStorage.setItem('code-display-settings', JSON.stringify(wrapped));
      useCodeDisplaySettingsStore.persist.rehydrate();
    },
  },

  {
    key: 'markdown-style',
    label: 'Markdown Style',
    read: () => {
      const state = useMarkdownStyleStore.getState();
      return state.settings as unknown as Record<string, unknown>;
    },
    write: (value) => {
      localStorage.setItem('markdown-style', JSON.stringify(value));
      useMarkdownStyleStore.setState({ settings: value as never });
    },
  },

  {
    // A key of its own rather than reusing `theme`: devices still running an
    // older release sync a whole palette object there, and neither side should
    // receive the other's shape.
    key: 'theme-mode',
    label: 'Day or Night',
    read: () => readLocalStorage('theme-mode'),
    write: (value) => {
      const mode = parseThemeMode(value);
      if (mode) useThemeStore.getState().setMode(mode);
    },
  },
];
