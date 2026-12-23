/**
 * Reads plain text (`.txt`, `.log`, `.rst`, `README`, …) into markdown.
 *
 * Plain text has structure too, it just isn't marked: titles are underlined or
 * shouted, paragraphs are separated by blank lines and wrapped by hand at 72
 * columns, tables are lined up with spaces. This recovers that structure so a
 * text file reads like a book instead of one long scroll of monospace.
 */
import { escapeInline, escapeLine, fenced } from './escape';

/** Words per page when a document has no headings of its own to turn pages at. */
const WORDS_PER_PART = 700;

/** Log lines per page. */
const LINES_PER_LOG_PAGE = 200;

/** Longest line that can still be a heading. */
const MAX_HEADING_LENGTH = 80;

const HEADING_WORDS =
  /^(chapter|part|book|section|appendix|prologue|epilogue|introduction|preface|foreword|afterword|conclusion|contents|act|scene)\b[^.!?]*$/i;

const BULLET = /^(\s*)([-*•‣◦▪–])\s+(\S.*)$/;
const NUMBERED = /^(\s*)(\d{1,3})[.)]\s+(\S.*)$/;

/** Whether text that arrived without a markdown extension is markdown anyway. */
export function looksLikeMarkdown(text: string): boolean {
  if (/^(```|~~~)/m.test(text)) return true;
  if (/^\s*\|?\s*:?-{3,}:?\s*\|[\s|:-]*$/m.test(text)) return true;

  const headings = text.match(/^#{1,6} \S/gm)?.length ?? 0;
  const links = text.match(/\[[^\]\n]+\]\([^)\s]+\)/g)?.length ?? 0;
  const strong = text.match(/\*\*[^*\n]+\*\*/g)?.length ?? 0;
  return headings > 0
    ? headings > 1 || links + strong > 0 || /^\s*#/.test(text)
    : links + strong > 2;
}

/** A line of `====`, `----`, `~~~~` or `****` under a title. */
function isUnderline(line: string | undefined, title: string): boolean {
  if (line === undefined) return false;
  const rule = line.trim();
  return /^([=\-~*^"+#])\1{2,}$/.test(rule) && rule.length >= title.trim().length * 0.6;
}

/** `* Heading` (Org) and `== Heading` (AsciiDoc) carry their level in the marker. */
function markerHeading(line: string, extension: string): string | null {
  const pattern =
    extension === '.org'
      ? /^(\*{1,6}) (\S.*)$/
      : extension === '.adoc'
        ? /^(={1,6}) (\S.*)$/
        : null;
  const match = pattern?.exec(line);
  return match ? `${'#'.repeat(match[1].length)} ${escapeInline(match[2])}` : null;
}

/** Whether a line standing alone between blank lines reads as a heading. */
function isStandaloneHeading(line: string): boolean {
  const text = line.trim();
  if (text.length > MAX_HEADING_LENGTH || /[,;]$/.test(text)) return false;
  if (HEADING_WORDS.test(text)) return true;

  // "2. Methods", "3.1 Sampling" — but not "4. Then we went home."
  if (/^\d+(\.\d+)*\.?\s+\p{Lu}[^.!?]*$/u.test(text)) return true;

  const letters = text.replace(/[^\p{L}]/gu, '');
  const isShouted = letters === letters.toUpperCase() && letters !== letters.toLowerCase();
  return isShouted && letters.length >= 3 && !/[.!]$/.test(text);
}

/**
 * Whether a block only makes sense in a fixed-width font: ASCII art, columns
 * lined up with spaces, indented listings.
 */
function isPreformatted(lines: string[]): boolean {
  const aligned = lines.filter(
    (line) =>
      /\S(\t| {3,})\S/.test(line) || /[│┌┐└┘├┤─═║╔╗╚╝█▄▀]/.test(line) || /^( {4}|\t)/.test(line)
  ).length;
  return lines.length > 1 && aligned >= lines.length * 0.6;
}

/** Whether line breaks are just an editor's wrapping rather than meant. */
function isHardWrapped(lines: string[]): boolean {
  if (lines.length < 2) return false;
  // Every line but the last runs close to the same right margin.
  const body = lines.slice(0, -1).map((line) => line.trimEnd().length);
  const margin = Math.max(...body);
  return margin >= 50 && margin <= 120 && body.every((length) => length >= margin * 0.72);
}

/** Bullets and numbers, with continuation lines folded into their item. */
function convertList(lines: string[]): string {
  const items: string[] = [];
  for (const line of lines) {
    const bullet = BULLET.exec(line);
    const numbered = bullet ? null : NUMBERED.exec(line);
    if (bullet) items.push(`${bullet[1]}- ${escapeInline(bullet[3])}`);
    else if (numbered) items.push(`${numbered[1]}${numbered[2]}. ${escapeInline(numbered[3])}`);
    else items[items.length - 1] += ` ${escapeInline(line.trim())}`;
  }
  return items.join('\n');
}

function convertBlock(lines: string[]): string {
  const isList = BULLET.test(lines[0]) || (NUMBERED.test(lines[0]) && lines.length > 1);
  if (isList) return convertList(lines);
  if (isPreformatted(lines)) return fenced(lines.join('\n'));

  const prose = lines.map((line) => line.trim());
  if (isHardWrapped(lines)) return escapeLine(prose.join(' '));
  // A trailing backslash is markdown's visible hard break. Two spaces would do
  // the same but get trimmed by anything that tidies whitespace.
  return prose.map(escapeLine).join('\\\n');
}

/** Splits long, heading-less prose into page-sized parts at paragraph breaks. */
function paginate(blocks: string[]): string[] {
  const total = countWords(blocks.join(' '));
  if (total <= WORDS_PER_PART * 1.5) return blocks;

  const pages: string[][] = [[]];
  let words = 0;
  for (const block of blocks) {
    if (words >= WORDS_PER_PART) {
      pages.push([]);
      words = 0;
    }
    pages[pages.length - 1].push(block);
    words += countWords(block);
  }
  return pages.flatMap((page, index) => [`## Part ${index + 1}`, ...page]);
}

const countWords = (text: string): number => text.split(/\s+/).filter(Boolean).length;

/**
 * Converts plain text to markdown.
 *
 * @param text - Decoded file contents.
 * @param title - Title to use when the text doesn't open with one.
 * @param extension - Lower-cased source extension, for the few plain-text
 *   dialects whose headings are marked (`.org`, `.adoc`).
 */
export function textToMarkdown(text: string, title: string, extension = ''): string {
  const normalized = text.replace(/\r\n?/g, '\n').replace(/\f/g, '\n\n');
  if (!normalized.trim()) return '';
  if (looksLikeMarkdown(normalized)) return `${normalized.trim()}\n`;

  const lines = normalized.split('\n').map((line) => line.trimEnd());
  const blocks: string[] = [];
  let headings = 0;
  let current: string[] = [];

  const flush = () => {
    if (current.length === 0) return;
    if (current.length === 1 && isStandaloneHeading(current[0])) {
      blocks.push(
        `${headings === 0 && blocks.length === 0 ? '#' : '##'} ${escapeInline(current[0].trim())}`
      );
      headings++;
    } else {
      blocks.push(convertBlock(current));
    }
    current = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) {
      flush();
      continue;
    }

    const marked = markerHeading(line, extension);
    if (marked) {
      flush();
      blocks.push(marked);
      headings++;
      continue;
    }

    // A title needs words in it; two rules in a row are just a divider.
    if (current.length === 0 && /[\p{L}\p{N}]/u.test(line) && isUnderline(lines[i + 1], line)) {
      const isTop = blocks.length === 0 || lines[i + 1].trim().startsWith('=');
      blocks.push(`${isTop ? '#' : '##'} ${escapeInline(line.trim())}`);
      headings++;
      i++;
      continue;
    }

    if (/^\s*([-=*_~#])\1{4,}\s*$/.test(line)) {
      flush();
      blocks.push('---');
      continue;
    }

    current.push(line);
  }
  flush();

  const heading = blocks[0]?.startsWith('# ') ? blocks.shift() : `# ${escapeInline(title)}`;
  return `${[heading, ...(headings > 1 ? blocks : paginate(blocks))].join('\n\n')}\n`;
}

/**
 * Converts a log (or subtitle, or any line-oriented file) to fenced pages.
 *
 * Every line stays exactly as written; only the terminal colour codes, which
 * would show up as noise, are removed.
 *
 * @param text - Decoded file contents.
 * @param title - Document title.
 */
export function logToMarkdown(text: string, title: string): string {
  const lines = text
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex -- matching terminal escapes is the point
    .replace(/\u001b\[[0-9;]*[A-Za-z]/g, '')
    .trimEnd()
    .split('\n');
  if (lines.length === 1 && !lines[0]) return '';

  const heading = `# ${escapeInline(title)}`;
  if (lines.length <= LINES_PER_LOG_PAGE * 1.25)
    return `${heading}\n\n${fenced(lines.join('\n'))}\n`;

  const pages: string[] = [heading];
  for (let start = 0; start < lines.length; start += LINES_PER_LOG_PAGE) {
    const page = lines.slice(start, start + LINES_PER_LOG_PAGE);
    pages.push(`## Lines ${start + 1} to ${start + page.length}`, fenced(page.join('\n')));
  }
  return `${pages.join('\n\n')}\n`;
}
