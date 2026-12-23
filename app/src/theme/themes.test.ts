import { describe, expect, it } from 'vitest';

import { parseStoredThemeMode, parseThemeMode } from './themes';

describe('parseThemeMode', () => {
  it('reads the current shape', () => {
    expect(parseThemeMode({ mode: 'day' })).toBe('day');
    expect(parseThemeMode({ mode: 'night' })).toBe('night');
  });

  it('maps a palette from the old catalogue by its polarity', () => {
    expect(parseThemeMode({ name: 'GitHub Dark', background: '#0d1117', isDark: true })).toBe(
      'night'
    );
    expect(parseThemeMode({ name: 'Paper', background: '#fff', isDark: false })).toBe('day');
  });

  it('rejects anything it does not recognise', () => {
    for (const value of [null, undefined, 'night', 3, [], {}, { mode: 'sepia' }]) {
      expect(parseThemeMode(value)).toBeNull();
    }
  });
});

describe('parseStoredThemeMode', () => {
  it('survives missing and corrupt storage', () => {
    expect(parseStoredThemeMode(null)).toBeNull();
    expect(parseStoredThemeMode('{oops')).toBeNull();
    expect(parseStoredThemeMode('{"mode":"night"}')).toBe('night');
  });
});
