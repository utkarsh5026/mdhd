import { parse as parseYaml } from 'yaml';

import type { HeadingLevel, MarkdownMetadata, MarkdownSection, ParseResult } from './types';

export type { HeadingLevel, MarkdownMetadata, MarkdownSection, ParseResult } from './types';

const AVERAGE_READING_SPEED_WPM = 250;

/**
 * Extracts YAML frontmatter from markdown content.
 *
 * Parses the `---` delimited YAML block at the start of the document and
 * returns both the parsed metadata and the remaining content without it.
 *
 * @param markdown - Raw markdown string potentially containing frontmatter.
 * @returns An object with the stripped `content`, parsed `metadata` (or `null`),
 *   and `frontmatterLineCount` for accurate line-number tracking.
 */
export function extractFrontmatter(markdown: string): {
  content: string;
  metadata: MarkdownMetadata | null;
  frontmatterLineCount: number;
  frontmatterError?: string;
} {
  const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
  const match = frontmatterRegex.exec(markdown);

  if (!match) {
    return { content: markdown, metadata: null, frontmatterLineCount: 0 };
  }

  try {
    const yamlContent = match[1];
    const data = parseYaml(yamlContent) as MarkdownMetadata;
    const content = markdown.slice(match[0].length);
    const hasMetadata = data && typeof data === 'object' && Object.keys(data).length > 0;
    const frontmatterLineCount = match[0].split('\n').length - (match[0].endsWith('\n') ? 1 : 0);

    return {
      content,
      metadata: hasMetadata ? data : null,
      frontmatterLineCount,
    };
  } catch (e) {
    console.error('Failed to parse frontmatter YAML:', e);
    return {
      content: markdown,
      metadata: null,
      frontmatterLineCount: 0,
      frontmatterError: e instanceof Error ? e.message : 'Invalid YAML frontmatter',
    };
  }
}

/**
 * Strips markdown formatting to produce plain text for word counting.
 *
 * Removes code blocks, inline code, headings, links, images,
 * bold/italic markers, and HTML tags.
 *
 * @param text - Raw markdown text to clean.
 * @returns Plain text with all markdown syntax removed.
 */
export function removeMarkdownFormatting(text: string): string {
  let cleanText = text;

  // Remove code blocks
  cleanText = cleanText.replace(
    /^[ \t]*(`{3,}|~{3,})[\s\S]*?(^[ \t]*\1[`~]*[ \t]*$|$(?![\s\S]))/gm,
    ''
  );

  // Remove inline code
  cleanText = cleanText.replace(/`[^`]*`/g, '');

  // Remove headings
  cleanText = cleanText.replace(/^#{1,6}\s+/gm, '');

  // Remove links but keep link text
  cleanText = cleanText.replace(/\[([^\]]+)]\([^)]+\)/g, '$1');

  // Remove images
  cleanText = cleanText.replace(/!\[[^\]]*]\([^)]+\)/g, '');

  // Remove bold/italic formatting
  cleanText = cleanText.replace(/(\*\*|__)(.*?)\1/g, '$2');
  cleanText = cleanText.replace(/([*_])(.*?)\1/g, '$2');

  // Remove HTML tags
  cleanText = cleanText.replace(/<[^>]*>/g, '');

  return cleanText;
}

/**
 * Strips markdown *syntax* while preserving code, for building a search index.
 *
 * Differs from {@link removeMarkdownFormatting}, which discards code entirely
 * because it exists to count prose words. Search has the opposite requirement:
 * a reader looking for `parseConfig` most likely wants the fenced block that
 * defines it, so fence markers and backticks are dropped but their contents
 * are kept verbatim — indentation and all, since leading whitespace is
 * meaningful when the match is rendered back as a snippet.
 *
 * Line offsets are preserved 1:1 with the input except for fence delimiter
 * lines, which are blanked rather than removed so surrounding line counts
 * stay stable.
 *
 * @param markdown - Raw markdown text to flatten.
 * @returns Plain text including code content, suitable for substring search.
 */
export function toSearchableText(markdown: string): string {
  if (!markdown) return '';

  const lines = markdown.split('\n');
  const result: string[] = [];
  let fence: string | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    const fenceMatch = /^(```+|~~~+)/.exec(trimmed);

    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (fence === null) {
        // Opening fence — drop the delimiter and its info string ("```ts").
        fence = marker[0];
        result.push('');
        continue;
      }
      if (marker[0] === fence) {
        fence = null;
        result.push('');
        continue;
      }
    }

    // Inside a fence everything is code: keep it exactly as written.
    result.push(fence !== null ? line : stripInlineMarkdown(line));
  }

  return result.join('\n');
}

/**
 * Removes inline markdown syntax from a single non-code line, keeping the
 * text a reader would actually see. Inline code is unwrapped rather than
 * dropped so identifiers written as `someFunction` remain searchable.
 */
function stripInlineMarkdown(line: string): string {
  return (
    line
      // Images first — otherwise the link rule eats their alt text.
      .replace(/!\[[^\]]*]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)]\([^)]*\)/g, '$1')
      // Heading hashes, blockquote markers and list bullets.
      .replace(/^#{1,6}\s+/, '')
      .replace(/^\s*>\s?/, '')
      // Unwrap inline code, keeping the identifier inside.
      .replace(/`([^`]*)`/g, '$1')
      .replace(/(\*\*|__)(.*?)\1/g, '$2')
      .replace(/([*_])(.*?)\1/g, '$2')
      .replace(/<[^>]*>/g, '')
  );
}

const UNSPACED_SCRIPTS =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Khmer}\p{Script=Lao}]/gu;

/**
 * Counts the number of words in a markdown string.
 *
 * Strips markdown formatting first, then splits on whitespace.
 *
 * @param text - Markdown text to count words in.
 * @returns The number of words, or `0` if the input is empty/falsy.
 */
export function countWords(text: string): number {
  if (!text) {
    return 0;
  }
  const cleanText = removeMarkdownFormatting(text);
  // Chinese, Japanese and Thai are written without spaces, so a whole page
  // would count as one word. Two characters to a word is the usual estimate.
  const unspaced = cleanText.match(UNSPACED_SCRIPTS)?.length ?? 0;
  const words = cleanText.replace(UNSPACED_SCRIPTS, ' ').match(/\S*[\p{L}\p{N}]\S*/gu)?.length ?? 0;
  return words + Math.ceil(unspaced / 2);
}

/**
 * Estimates reading time in milliseconds for a given word count.
 *
 * @param wordCount - Total number of words to read.
 * @param readingSpeed - Words per minute (defaults to 250 WPM).
 * @returns Estimated reading time in milliseconds (minimum 1 minute).
 */
export function estimateReadingTime(
  wordCount: number,
  readingSpeed = AVERAGE_READING_SPEED_WPM
): number {
  const minutes = Math.max(1, wordCount / readingSpeed);
  return minutes * 60 * 1000;
}
/** Seconds to take in one line of code. Slower than prose, line for line. */
const SECONDS_PER_CODE_LINE = 3;

/**
 * Whole minutes it takes to read a run of sections, code included.
 *
 * @param sections - The sections still to read.
 * @returns At least 1, unless there is nothing to read at all.
 */
export function readingMinutes(
  sections: readonly Pick<MarkdownSection, 'wordCount' | 'codeLines'>[]
): number {
  if (sections.length === 0) return 0;
  const minutes = sections.reduce(
    (sum, { wordCount, codeLines = 0 }) =>
      sum + wordCount / AVERAGE_READING_SPEED_WPM + (codeLines * SECONDS_PER_CODE_LINE) / 60,
    0
  );
  return Math.max(1, Math.round(minutes));
}

/**
 * Reduces a heading's inline markdown to the words a reader sees, for places
 * that show it as a plain label (tabs, spines, tooltips).
 *
 * Unlike a blanket strip this leaves `snake_case` and lone asterisks alone.
 *
 * @example
 * plainHeading('The **`read_file`** [helper](./x.md) ##') // => 'The read_file helper'
 */
export function plainHeading(raw: string): string {
  const text = raw
    .replace(/\s+#+\s*$/, '')
    .replace(/!\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)](\([^)]*\)|\[[^\]]*])/g, '$1')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/<(https?:[^>]+)>/g, '$1')
    .replace(/(\*\*|~~)(?=\S)(.+?)(?<=\S)\1/g, '$2')
    .replace(/(?<![\p{L}\p{N}_])(__?)(?=\S)(.+?)(?<=\S)\1(?![\p{L}\p{N}_])/gu, '$2')
    .replace(/\*(?=\S)([^*]+?)(?<=\S)\*/g, '$1')
    .replace(/(`+)(.+?)\1/g, '$2')
    .replace(/\\([\\`*_{}[\]()#+\-.!<>~|&])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return text || raw.trim();
}

/** Text that can sit above a `---` and still be a paragraph turned into a heading. */
const SETEXT_CANDIDATE = /^ {0,3}(?![#>|`~+*-]|\d+[.)]\s)\S/;

/**
 * Parses raw markdown into navigable sections split by headings (H1–H3).
 *
 * Splits the document at each heading boundary — `#` headings and underlined
 * ones alike — preserving code blocks intact. Content before the first heading
 * becomes an "Introduction" section. YAML frontmatter is extracted separately
 * as metadata. Each section includes accurate `startLine`/`endLine` offsets and
 * a computed `wordCount`.
 *
 * @param markdown - The full raw markdown string to parse.
 * @returns A `ParseResult` containing the ordered `sections` array and
 *   optional `metadata` from frontmatter.
 */
export const parseMarkdownIntoSections = (markdown: string): ParseResult => {
  const { content, metadata, frontmatterLineCount, frontmatterError } =
    extractFrontmatter(markdown);
  const lines = content.split('\n');
  const totalLines = markdown.split('\n').length;

  /** A section under construction. Lines are joined once, at the end. */
  interface Draft {
    id: string;
    title: string;
    level: HeadingLevel | 0;
    startLine: number;
    endLine: number;
    codeLines: number;
    lines: string[];
  }

  const drafts: Draft[] = [];
  const usedIds = new Set<string>();
  /** The fence that opened the current code block, e.g. ```` ```` ````. */
  let fence: string | null = null;

  let current: Draft = {
    id: 'introduction',
    title: 'Introduction',
    level: 0,
    startLine: frontmatterLineCount,
    endLine: totalLines,
    codeLines: 0,
    lines: [],
  };

  const uniqueId = (title: string): string => {
    const slug = slugify(title) || 'section';
    let id = slug;
    for (let n = 1; usedIds.has(id); n++) id = `${slug}-${n}`;
    usedIds.add(id);
    return id;
  };

  const finish = (draft: Draft) => {
    // An introduction only exists if something was written before the first heading.
    if (draft.level > 0 || draft.lines.some((line) => line.trim())) drafts.push(draft);
  };

  const startSection = (raw: string, level: HeadingLevel, line: number) => {
    current.endLine = line;
    finish(current);
    const title = plainHeading(raw);
    current = {
      id: uniqueId(title),
      title,
      level,
      startLine: line,
      endLine: totalLines,
      codeLines: 0,
      lines: [`${'#'.repeat(level)} ${raw}`],
    };
  };

  for (let i = 0; i < lines.length; i++) {
    // Only the carriage return goes: two trailing spaces are a line break.
    const line = lines[i].replace(/\r$/, '');
    const marker = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);

    if (fence !== null) {
      const closes = marker && marker[1].startsWith(fence) && !marker[2].trim();
      if (closes) fence = null;
      else current.codeLines++;
      current.lines.push(line);
      continue;
    }

    // An info string can't contain a backtick; if it does this is inline code.
    if (marker && !(marker[1][0] === '`' && marker[2].includes('`'))) {
      fence = marker[1];
      current.lines.push(line);
      continue;
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      startSection(heading[2].trim(), heading[1].length as HeadingLevel, i + frontmatterLineCount);
      continue;
    }

    const underline = /^ {0,3}(={2,}|-{3,})\s*$/.exec(lines[i + 1] ?? '');
    const startsParagraph = i === 0 || !lines[i - 1].trim();
    if (underline && startsParagraph && SETEXT_CANDIDATE.test(line)) {
      startSection(line.trim(), underline[1][0] === '=' ? 1 : 2, i + frontmatterLineCount);
      i++;
      continue;
    }

    current.lines.push(line);
  }
  finish(current);

  const sections: MarkdownSection[] = drafts.map(({ lines: body, ...draft }) => {
    const text = body.join('\n') + '\n';
    return { ...draft, content: text, wordCount: countWords(text) } as MarkdownSection;
  });

  return {
    sections,
    metadata,
    ...(frontmatterError && { frontmatterError }),
  };
};

/**
 * Converts a heading string into a URL-friendly slug for use as a section ID.
 *
 * Lowercases the text, strips punctuation (letters of every script stay), and replaces whitespace
 * with hyphens.
 *
 * @param text - The heading text to slugify.
 * @returns A lowercase, hyphen-separated slug string.
 *
 * @example
 * slugify('Getting Started!') // => 'getting-started'
 * slugify('API v2 — Overview') // => 'api-v2--overview'
 */
export const slugify = (text: string): string => {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}_\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
};
