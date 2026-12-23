import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { convertToMarkdown } from './convert';
import { DocumentConversionError } from './types';

/**
 * A `File`-like object over raw bytes. jsdom's `Blob` has no `arrayBuffer`, so
 * the two members the converters touch are provided directly.
 */
function file(name: string, content: string | Uint8Array): File {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content;
  // Copied into this realm's buffer: jsdom's encoder returns a foreign one.
  const copy = Uint8Array.from(bytes);
  return { name, arrayBuffer: async () => copy.buffer } as unknown as File;
}

const fixture = (name: string): File =>
  file(name, new Uint8Array(readFileSync(join(__dirname, '__fixtures__', name))));

const read = async (name: string, content: string | Uint8Array) =>
  (await convertToMarkdown(file(name, content))).markdown;

describe('word processor files', () => {
  it.each(['report.odt', 'report.rtf'])(
    'reads headings, lists, tables and links from %s',
    async (name) => {
      const { markdown, filename } = await convertToMarkdown(fixture(name));

      expect(filename).toBe('report.md');
      expect(markdown).toMatch(/^# Quarterly Report$/m);
      expect(markdown).toMatch(/^## By region$/m);
      expect(markdown).toContain('**up 12%**');
      expect(markdown).toContain('“the café”');
      expect(markdown).toContain('日本語');
      expect(markdown).toMatch(/^- +North$/m);
      expect(markdown).toMatch(/^1\. +First$/m);
      expect(markdown).toMatch(/\| North \| 10 \| 12 \|/);
      expect(markdown).toMatch(/\[the site]\(<?https:\/\/example\.com\/a_b>?\)/);
    }
  );

  it('reads the text of a legacy .doc', async () => {
    const { markdown } = await convertToMarkdown(fixture('report.doc'));
    expect(markdown).toContain('Quarterly Report');
    expect(markdown).toContain('Revenue was up 12% & costs fell');
    expect(markdown).toContain('naïve');
    expect(markdown).toContain('日本語');
    expect(markdown).toMatch(/North\s+10\s+12/);
    // eslint-disable-next-line no-control-regex -- none may leak through
    expect(markdown).not.toMatch(/[\u0000-\u0008\u000b-\u001f]/);
    expect(markdown).not.toContain('HYPERLINK');
  });

  it('opens RTF and HTML that were saved with a .doc name', async () => {
    expect(await read('a.doc', '{\\rtf1\\ansi Hello {\\b there}\\par}')).toContain(
      'Hello **there**'
    );
    expect(await read('b.doc', '<html><body><h1>Hi</h1></body></html>')).toBe('# Hi\n');
  });

  it('says so when a document is damaged', async () => {
    const broken = file('x.doc', Uint8Array.of(0xd0, 0xcf, 0x11, 0xe0, 1, 2, 3));
    await expect(convertToMarkdown(broken)).rejects.toThrow(/saving it as \.docx/);
  });
});

describe('plain text', () => {
  it('finds titles, rejoins wrapped lines and keeps lists', async () => {
    const markdown = await read(
      'notes.txt',
      [
        'MY TRIP',
        '',
        'This paragraph was wrapped by hand at about seventy columns, as people',
        'used to do when they wrote plain text files and sent them around by the',
        'mail.',
        '',
        'Packing',
        '-------',
        '* socks',
        '* a very *warm* hat',
      ].join('\r\n')
    );
    expect(markdown).toBe(
      '# MY TRIP\n\nThis paragraph was wrapped by hand at about seventy columns, as people used to do when they wrote plain text files and sent them around by the mail.\n\n## Packing\n\n- socks\n- a very \\*warm\\* hat\n'
    );
  });

  it('keeps short lines apart, as in a poem or an address', async () => {
    expect(await read('poem.txt', 'Roses are red\nViolets are blue\n')).toBe(
      '# poem\n\nRoses are red\\\nViolets are blue\n'
    );
  });

  it('shows markdown characters instead of obeying them', async () => {
    const markdown = await read('a.txt', 'Use file_name_here, a*b*c, <tag> and 1. nothing.\n');
    expect(markdown).toContain('file\\_name\\_here, a\\*b\\*c, \\<tag\\>');
  });

  it('keeps columns and drawings in a fixed-width block', async () => {
    const table = 'name     size    owner\na.txt    10      root\nb.txt    2000    root';
    expect(await read('ls.txt', table)).toContain('```text\n' + table + '\n```');
  });

  it('reads markdown that was saved as .txt', async () => {
    const source = '# Title\n\n- **a**\n\n## Two\n';
    expect(await read('a.txt', source)).toBe(source);
  });

  it('splits a long unbroken text into parts', async () => {
    const paragraph = `${'word '.repeat(119)}end.`;
    const markdown = await read('novel.txt', Array(20).fill(paragraph).join('\n\n'));
    expect(markdown.match(/^## Part \d+$/gm)?.length).toBe(4);
  });

  it('opens files with no extension or an unknown one, if they are text', async () => {
    expect(await read('README', 'Hello there.')).toContain('Hello there.');
    const { filename, markdown } = await convertToMarkdown(file('a.xyz', 'Dear diary'));
    expect(filename).toBe('a.xyz.md');
    expect(markdown).toContain('Dear diary');
  });

  it('refuses files that are not text', async () => {
    const png = file('a.png', Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 13));
    await expect(convertToMarkdown(png)).rejects.toBeInstanceOf(DocumentConversionError);
    await expect(convertToMarkdown(file('a.pdf', '%PDF-1.7\n'))).rejects.toThrow(/PDF/);
  });
});

describe('encodings', () => {
  const utf16 = (text: string, bom: boolean) =>
    Uint8Array.from([
      ...(bom ? [0xff, 0xfe] : []),
      ...new Uint8Array(Uint16Array.from(text, (c) => c.charCodeAt(0)).buffer),
    ]);

  it.each([true, false])('reads UTF-16 (byte-order mark: %s)', async (bom) => {
    expect(await read('a.txt', utf16('Hello from Notepad, é', bom))).toContain(
      'Hello from Notepad, é'
    );
  });

  it('reads Windows-1252', async () => {
    const bytes = Uint8Array.of(0x93, 0x63, 0x61, 0x66, 0xe9, 0x94);
    expect(await read('a.txt', bytes)).toContain('“café”');
  });

  it('drops a UTF-8 byte-order mark', async () => {
    expect(await read('a.md', '\ufeff# Hi\n')).toBe('# Hi\n');
  });
});

describe('tables and logs', () => {
  it('reads CSV with quotes, pipes, line breaks and uneven rows', async () => {
    const markdown = await read('a.csv', 'name,note\n"Ann, B","a|b\nc ""d"""\nShort\n');
    expect(markdown).toBe(
      '# a\n\n| name | note |\n| --- | --- |\n| Ann, B | a\\|b<br>c "d" |\n| Short |  |\n'
    );
  });

  it('detects semicolons', async () => {
    expect(await read('a.csv', 'a;b\n1,5;2\n')).toContain('| 1,5 | 2 |');
  });

  it('pages long tables and repeats the header', async () => {
    const rows = Array.from({ length: 250 }, (_, i) => `${i}\tx`).join('\n');
    const markdown = await read('a.tsv', `id\tv\n${rows}`);
    expect(markdown.match(/^## Rows/gm)).toHaveLength(3);
    expect(markdown.match(/^\| id \| v \|$/gm)).toHaveLength(3);
  });

  it('keeps logs verbatim without colour codes', async () => {
    const markdown = await read('a.log', '\u001b[31mERROR\u001b[0m  x_y ``` z\n');
    expect(markdown).toBe('# a\n\n````text\nERROR  x_y ``` z\n````\n');
  });
});
