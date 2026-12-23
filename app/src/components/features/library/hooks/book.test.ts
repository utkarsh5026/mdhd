import { describe, expect, it } from 'vitest';

import {
  type Book,
  fitTitle,
  formatReadingTime,
  spineColors,
  spineWidth,
  summarizeShelf,
} from './book';

describe('spineColors', () => {
  it('never puts two of a colour side by side', () => {
    const colors = spineColors(Array.from({ length: 400 }, (_, i) => `book-${i}`));
    colors.slice(1).forEach((color, i) => expect(color).not.toBe(colors[i]));
  });
});

describe('fitTitle', () => {
  it('leaves a title that fits alone', () => {
    expect(fitTitle('Short', 10)).toBe('Short');
  });

  it('cuts long and unbroken titles', () => {
    expect(fitTitle('a'.repeat(300), 20)).toBe(`${'a'.repeat(20)}…`);
  });

  it('counts wide characters double and keeps emoji whole', () => {
    expect(fitTitle('漢字漢字漢字', 8)).toBe('漢字漢字…');
    expect(fitTitle('👩‍👩‍👧‍👦👩‍👩‍👧‍👦', 2)).toBe('👩‍👩‍👧‍👦…');
  });
});

describe('spineWidth', () => {
  it('grows with the reading time but stays on the shelf', () => {
    expect(spineWidth(1)).toBeLessThan(spineWidth(20));
    expect(spineWidth(100_000)).toBe(170);
  });
});

describe('summarizeShelf', () => {
  const book = (status: Book['status'], minutesLeft: number) => ({ status, minutesLeft }) as Book;

  it('counts books by stage and leaves finished ones out of the time', () => {
    expect(
      summarizeShelf([book('new', 7), book('reading', 12), book('reading', 3), book('finished', 5)])
    ).toEqual({ minutesLeft: 22, counts: { new: 1, reading: 2, finished: 1 } });
  });
});

describe('formatReadingTime', () => {
  it.each([
    [1, '1 min'],
    [59, '59 min'],
    [60, '1 hr'],
    [125, '2 hr 5 min'],
    [599, '9 hr 59 min'],
    [610, '10 hr'],
  ])('writes %i minutes as %s', (minutes, text) => {
    expect(formatReadingTime(minutes)).toBe(text);
  });
});
