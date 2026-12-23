/** Reads Rich Text Format (`.rtf`, from WordPad and TextEdit) into markdown. */
import { escapeInline } from './escape';
import { DocumentConversionError } from './types';

/** Groups that hold machinery rather than the document's words. */
const SKIPPED_DESTINATIONS = new Set([
  'fonttbl',
  'colortbl',
  'stylesheet',
  'info',
  'pict',
  'object',
  'header',
  'headerl',
  'headerr',
  'headerf',
  'footer',
  'footerl',
  'footerr',
  'footerf',
  'footnote',
  'listtable',
  'listoverridetable',
  'themedata',
  'generator',
  'xmlnstbl',
]);

/** Control words that stand for a character. */
const SYMBOLS: Readonly<Record<string, string>> = {
  tab: ' ',
  emdash: '—',
  endash: '–',
  lquote: '‘',
  rquote: '’',
  ldblquote: '“',
  rdblquote: '”',
  bullet: '•',
  emspace: ' ',
  enspace: ' ',
};

/** Where a group's text goes: into the document, or somewhere it is only read. */
type Target = 'body' | 'marker' | 'field';

interface GroupState {
  skip: boolean;
  target: Target;
  /** Destination of the hyperlink field this group belongs to. */
  href: string;
  bold: boolean;
  italic: boolean;
  /** How many fallback characters follow each `\uN`. */
  unicodeSkip: number;
}

interface Run {
  text: string;
  href: string;
  bold: boolean;
  italic: boolean;
}

/** Style numbers named "heading N" in the stylesheet, mapped to their level. */
function readHeadingStyles(rtf: string): Map<number, number> {
  const styles = new Map<number, number>();
  for (const [, style, level] of rtf.matchAll(/\{\\s(\d+)[^{};]*?\bheading (\d)[^;]*;\}/gi)) {
    styles.set(Number(style), Number(level));
  }
  return styles;
}

function renderRuns(runs: Run[], plain: boolean): string {
  // Neighbouring runs with the same look are one run; RTF splits them freely.
  const merged: Run[] = [];
  for (const run of runs) {
    const last = merged[merged.length - 1];
    if (last && last.bold === run.bold && last.italic === run.italic && last.href === run.href)
      last.text += run.text;
    else merged.push({ ...run });
  }

  return merged
    .map(({ text, bold, italic, href }) => {
      const marker = plain ? '' : `${bold ? '**' : ''}${italic ? '*' : ''}`;
      const [, before, core, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)!;
      if (!core) return text;
      // Markers must hug the words, not the spaces around them.
      const styled = `${marker}${href ? core.replace(/[[\]\\*_`]/g, '\\$&') : escapeInline(core)}${marker}`;
      return `${before}${href ? `[${styled}](<${href}>)` : styled}${after}`;
    })
    .join('');
}

/** Walks the token stream, emitting markdown blocks. */
function parse(rtf: string): string {
  const headingStyles = readHeadingStyles(rtf);
  const codepage = /\\ansicpg(\d+)/.exec(rtf)?.[1] ?? '1252';
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(codepage === '65001' ? 'utf-8' : `windows-${codepage}`);
  } catch {
    decoder = new TextDecoder('windows-1252');
  }

  const token = /\\([a-z]+)(-?\d+)? ?|\\'([0-9a-f]{2})|\\([^a-z])|([{}])|([^\\{}]+)/gi;
  const stack: GroupState[] = [];
  let state: GroupState = {
    skip: false,
    target: 'body',
    href: '',
    bold: false,
    italic: false,
    unicodeSkip: 1,
  };
  let pendingSkip = 0;

  const blocks: string[] = [];
  let runs: Run[] = [];
  let heading = 0;
  /** The bullet or number Word wrote out for this paragraph. */
  let marker = '';
  let listDepth = 0;
  let field = '';
  let inTable = false;
  let row: string[] = [];
  let table: string[][] = [];

  const add = (text: string) => {
    if (state.skip || !text) return;
    const { target, bold, italic, href } = state;
    if (target === 'marker') marker += text;
    else if (target === 'field') field += text;
    else runs.push({ text, bold, italic, href });
  };

  const flushTable = () => {
    if (table.length === 0) return;
    const width = Math.max(...table.map((cells) => cells.length));
    const line = (cells: string[]) =>
      `| ${Array.from({ length: width }, (_, i) => cells[i] ?? '').join(' | ')} |`;
    const [head, ...body] = table;
    blocks.push([line(head), `|${' --- |'.repeat(width)}`, ...body.map(line)].join('\n'));
    table = [];
  };

  const endParagraph = () => {
    const typedBullet = /^\s*[•·]\s*/;
    if (typedBullet.test(runs[0]?.text ?? '')) {
      runs[0].text = runs[0].text.replace(typedBullet, '');
      marker = '•';
    }
    const number = /^\s*(\d+)[.)]/.exec(marker)?.[1];
    const isItem = marker.trim() !== '';

    const text = renderRuns(runs, heading > 0).trim();
    if (inTable) {
      // Paragraphs inside a cell are joined; the cell itself ends at `\cell`.
      if (text) runs = [...runs, { text: ' ', bold: false, italic: false, href: '' }];
      return;
    }
    flushTable();
    if (text) {
      if (heading > 0) blocks.push(`${'#'.repeat(heading)} ${text.replace(/\s*\n\s*/g, ' ')}`);
      else if (isItem) {
        const indent = '    '.repeat(listDepth);
        blocks.push(`${indent}${number ? `${number}.` : '-'} ${text.replace(/\n/g, ' ')}`);
      } else blocks.push(text.replace(/^([#+=-]|\d+[.)](?=\s))/, '\\$1').replace(/\n/g, '\\\n'));
    }
    runs = [];
    marker = '';
  };

  for (const match of rtf.matchAll(token)) {
    const [, word, param, hex, symbol, brace, literal] = match;
    const offset = match.index;
    if (brace === '{') {
      stack.push({ ...state });
      continue;
    }
    if (brace === '}') {
      if (state.target === 'field' && stack[stack.length - 1]?.target !== 'field') {
        // Fields nest one group deep around their result, so the link belongs
        // to the group that holds both.
        const holder = stack[stack.length - 1];
        const href = /HYPERLINK\s+"([^"]+)"/.exec(field)?.[1];
        if (holder && href) holder.href = href;
        field = '';
      }
      state = stack.pop() ?? state;
      continue;
    }
    if (hex) {
      if (pendingSkip > 0) pendingSkip--;
      else add(decoder.decode(Uint8Array.of(parseInt(hex, 16))));
      continue;
    }
    if (literal) {
      let text = literal.replace(/[\r\n]/g, '');
      if (pendingSkip > 0) {
        const dropped = Math.min(pendingSkip, text.length);
        text = text.slice(dropped);
        pendingSkip -= dropped;
      }
      add(text);
      continue;
    }
    if (symbol) {
      if (symbol === '*') state.skip = !/^\\fldinst/.test(rtf.slice(offset + 2, offset + 10));
      else if (symbol === '~') add('\u00a0');
      else if (symbol === '_') add('-');
      else if (symbol === '\n' || symbol === '\r') endParagraph();
      else if ('\\{}'.includes(symbol)) add(symbol);
      continue;
    }

    const value = param === undefined ? null : Number(param);
    if (SKIPPED_DESTINATIONS.has(word)) state.skip = true;
    if (state.skip) continue;

    if (word === 'fldinst') state.target = 'field';
    else if (word === 'listtext' || word === 'pntext') state.target = 'marker';
    else if (word === 'ilvl') listDepth = value ?? 0;
    else if (SYMBOLS[word]) add(SYMBOLS[word]);
    else if (word === 'par' || word === 'sect' || word === 'page') endParagraph();
    else if (word === 'line') add('\n');
    else if (word === 'b') state.bold = value !== 0;
    else if (word === 'i') state.italic = value !== 0;
    else if (word === 'plain') state.bold = state.italic = false;
    else if (word === 'uc') state.unicodeSkip = value ?? 1;
    else if (word === 'u' && value !== null) {
      add(String.fromCharCode(value < 0 ? value + 65536 : value));
      pendingSkip = state.unicodeSkip;
    } else if (word === 'pard') {
      // Written inside list markers too, where it must not end the paragraph.
      if (state.target === 'body') {
        heading = 0;
        inTable = false;
        listDepth = 0;
      }
    } else if (word === 'intbl') inTable = true;
    else if (word === 's' && value !== null) heading = headingStyles.get(value) ?? heading;
    else if (word === 'outlinelevel' && value !== null && value < 6) heading = value + 1;
    else if (word === 'cell') {
      row.push(renderRuns(runs, false).trim().replace(/\n/g, '<br>'));
      runs = [];
    } else if (word === 'row') {
      if (row.length > 0) table.push(row);
      row = [];
    }
  }
  inTable = false;
  endParagraph();
  flushTable();

  // Consecutive items belong to one list.
  const isListItem = (block: string | undefined) => /^\s*(-|\d+\.) /.test(block ?? '');
  return blocks
    .map((block, index) => {
      const joins = isListItem(block) && isListItem(blocks[index + 1]);
      return block + (joins ? '\n' : '\n\n');
    })
    .join('');
}

/**
 * Converts a rich-text file to markdown.
 *
 * @param source - The file's text. RTF is ASCII with escapes, so any
 *   Latin-compatible decoding of the bytes will do.
 * @param filename - For the error, should there be one.
 * @throws {DocumentConversionError} When the text isn't RTF.
 */
export function rtfToMarkdown(source: string, filename: string): string {
  if (!source.trimStart().startsWith('{\\rtf')) {
    throw new DocumentConversionError(filename, 'This file is named .rtf but is not rich text');
  }
  return `${parse(source).trim()}\n`;
}
