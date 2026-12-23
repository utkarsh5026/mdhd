import { describe, expect, it } from 'vitest';

import { detectFormat, getExtension, isImportable, toMarkdownFilename } from './formats';

describe('getExtension', () => {
  it('returns the lower-cased extension with its dot', () => {
    expect(getExtension('Report.DOCX')).toBe('.docx');
  });

  it('uses only the final dot', () => {
    expect(getExtension('notes.backup.md')).toBe('.md');
  });

  it('returns empty string when there is no extension', () => {
    expect(getExtension('README')).toBe('');
  });

  it('treats a leading dot as a hidden file, not an extension', () => {
    expect(getExtension('.gitignore')).toBe('');
  });
});

describe('detectFormat', () => {
  it.each([
    ['notes.md', 'markdown'],
    ['notes.markdown', 'markdown'],
    ['Report.docx', 'docx'],
    ['Report.DOCX', 'docx'],
    ['page.html', 'html'],
    ['page.htm', 'html'],
  ])('maps %s to %s', (filename, expected) => {
    expect(detectFormat(filename)).toBe(expected);
  });

  it.each([
    ['Report.doc', 'doc'],
    ['Report.odt', 'odt'],
    ['Letter.RTF', 'rtf'],
    ['novel.txt', 'text'],
    ['guide.rst', 'text'],
    ['README', 'text'],
    ['docs/LICENSE', 'text'],
    ['server.log', 'log'],
    ['film.srt', 'log'],
    ['sales.csv', 'table'],
    ['sales.tsv', 'table'],
    ['notebook.ipynb', 'code'],
  ])('maps %s to %s', (filename, expected) => {
    expect(detectFormat(filename)).toBe(expected);
  });

  it.each(['image.png', 'sheet.xlsx', 'archive.zip', 'mystery'])(
    'says nothing about %s',
    (filename) => {
      expect(detectFormat(filename)).toBeNull();
    }
  );
});

describe('isImportable', () => {
  it('accepts markdown and convertible formats', () => {
    expect(isImportable('a.md')).toBe(true);
    expect(isImportable('a.docx')).toBe(true);
  });

  it('rejects everything else', () => {
    expect(isImportable('a.pdf')).toBe(false);
  });
});

describe('toMarkdownFilename', () => {
  it('rewrites a converted extension to .md', () => {
    expect(toMarkdownFilename('Q3 Report.docx')).toBe('Q3 Report.md');
  });

  it('leaves .md untouched', () => {
    expect(toMarkdownFilename('notes.md')).toBe('notes.md');
  });

  it('normalizes .markdown to .md', () => {
    expect(toMarkdownFilename('notes.markdown')).toBe('notes.md');
  });

  it('appends .md when there is no extension', () => {
    expect(toMarkdownFilename('README')).toBe('README.md');
  });

  it('preserves dots inside the base name', () => {
    expect(toMarkdownFilename('v1.2.final.docx')).toBe('v1.2.final.md');
  });
});
