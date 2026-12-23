import { detectCodeLanguage } from './code-languages';
import type { ImportFormat } from './types';

/**
 * Maps a lower-cased file extension (including the dot) to the format that
 * handles it.
 *
 * `.docx` covers both Microsoft Word and Google Docs — Docs' "Download → Word"
 * export produces a standard OOXML `.docx`. Google Docs can also export
 * markdown directly, which lands in the `markdown` pass-through.
 */
const EXTENSION_FORMATS: Readonly<Record<string, ImportFormat>> = {
  '.md': 'markdown',
  '.markdown': 'markdown',
  '.mdown': 'markdown',
  '.mkd': 'markdown',
  '.mdx': 'markdown',
  '.docx': 'docx',
  '.docm': 'docx',
  '.dotx': 'docx',
  '.doc': 'doc',
  '.dot': 'doc',
  '.odt': 'odt',
  '.ott': 'odt',
  '.rtf': 'rtf',
  '.html': 'html',
  '.htm': 'html',
  '.xhtml': 'html',
  '.csv': 'table',
  '.tsv': 'table',
  '.txt': 'text',
  '.text': 'text',
  '.rst': 'text',
  '.org': 'text',
  '.adoc': 'text',
  '.asciidoc': 'text',
  '.nfo': 'text',
  '.log': 'log',
  '.srt': 'log',
  '.vtt': 'log',
};

/** Extension-less files that are prose by long convention. */
const TEXT_FILENAMES = new Set([
  'readme',
  'license',
  'licence',
  'copying',
  'changelog',
  'changes',
  'history',
  'news',
  'notice',
  'authors',
  'contributors',
  'contributing',
  'install',
  'todo',
]);

/**
 * Extracts the lower-cased extension from a filename, including the leading dot.
 *
 * @param filename - A bare filename or full path.
 * @returns The extension (e.g. `.docx`), or an empty string when there is none.
 */
export function getExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  if (dot <= 0) return '';
  return filename.slice(dot).toLowerCase();
}

/**
 * Resolves the import format for a filename.
 *
 * Prose formats win over source: `.html` is converted to markdown rather than
 * shown as HTML source, because that is what someone importing a saved web page
 * wants. To read markup as code, rename it (`page.html` → `page.xml`).
 *
 * @param filename - A bare filename or full path.
 * @returns The matching {@link ImportFormat}, or `null` when the name alone
 *   doesn't say. That is not a refusal: `convertToMarkdown` then looks at the
 *   bytes, and opens the file if they turn out to be text.
 */
export function detectFormat(filename: string): ImportFormat | null {
  const known = EXTENSION_FORMATS[getExtension(filename)];
  if (known) return known;
  if (detectCodeLanguage(filename) !== null) return 'code';

  const basename = (filename.split('/').pop() ?? filename).toLowerCase();
  return TEXT_FILENAMES.has(basename) ? 'text' : null;
}

/**
 * Whether a filename is of a kind MDHD recognises.
 *
 * Only for sifting a whole folder, where lock files and caches should be left
 * behind. A file someone picked by hand is always tried, whatever it is called.
 *
 * @param filename - A bare filename or full path.
 */
export function isImportable(filename: string): boolean {
  return detectFormat(filename) !== null;
}

/**
 * Rewrites a filename's extension to `.md`, leaving markdown files untouched.
 *
 * Used so a converted `Q3 Report.docx` is stored — and later renamed, shared,
 * and synced — as `Q3 Report.md`.
 *
 * Source files, and files of a kind MDHD doesn't know, keep their original
 * extension and gain `.md` on top (`main.rs` → `main.rs.md`): the language stays
 * visible in the file tree, and the `main.rs` / `main.py` of a mixed-language
 * directory don't collide.
 *
 * @param filename - The source filename.
 * @returns The filename with a `.md` extension.
 */
export function toMarkdownFilename(filename: string): string {
  const ext = getExtension(filename);
  if (ext === '.md') return filename;
  const format = detectFormat(filename);
  if (!ext || format === 'code' || format === null) return `${filename}.md`;
  return `${filename.slice(0, -ext.length)}.md`;
}
