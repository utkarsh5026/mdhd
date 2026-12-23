/** Bare web addresses, which must survive escaping intact to stay clickable. */
const URL_PATTERN = /\bhttps?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]}'’”]/g;

/** Characters that start inline formatting anywhere in a line. */
const INLINE_SPECIALS = /[\\`*_[\]<>~|]/g;

/**
 * Escapes text that was never markdown, so a stray `*` or `_` in it is shown
 * rather than obeyed.
 *
 * @param text - A single line of plain text.
 */
export function escapeInline(text: string): string {
  let result = '';
  let last = 0;

  for (const match of text.matchAll(URL_PATTERN)) {
    result += escapeSpan(text.slice(last, match.index)) + `<${match[0]}>`;
    last = match.index + match[0].length;
  }
  return result + escapeSpan(text.slice(last));
}

const escapeSpan = (span: string): string =>
  span.replace(INLINE_SPECIALS, '\\$&').replace(/&(?=#?\w+;)/g, '\\&');

/**
 * Escapes one line of prose, including the characters that only mean something
 * at the start of a line (`# `, `- `, `1. `, `===`).
 */
export function escapeLine(line: string): string {
  return escapeInline(line)
    .replace(/^(\s*)([#+=-])/, '$1\\$2')
    .replace(/^(\s*\d+)([.)])(?=\s|$)/, '$1\\$2');
}

/**
 * Wraps text in a fence longer than any run of backticks inside it.
 *
 * @param body - The literal text.
 * @param language - Info string for the opening fence.
 */
export function fenced(body: string, language = 'text'): string {
  const longest = Math.max(2, ...Array.from(body.matchAll(/`+/g), (run) => run[0].length));
  const fence = '`'.repeat(longest + 1);
  return `${fence}${language}\n${body}\n${fence}`;
}
