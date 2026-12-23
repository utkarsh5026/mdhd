/** Reads `.csv` and `.tsv` files into markdown tables. */
import { escapeInline } from './escape';

/** Rows per page. Keeps a 10,000-row export turning pages instead of freezing on one. */
const ROWS_PER_PAGE = 100;

const DELIMITERS = [',', '\t', ';', '|'] as const;

/**
 * Splits delimited text into rows, honouring quotes (RFC 4180): a quoted field
 * may contain the delimiter, line breaks, and doubled quotes.
 */
export function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  const endField = () => {
    row.push(field);
    field = '';
  };
  const endRow = () => {
    endField();
    if (row.some((cell) => cell.trim())) rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && field.trim() === '') {
      field = '';
      quoted = true;
    } else if (char === delimiter) endField();
    else if (char === '\n') endRow();
    else if (char !== '\r') field += char;
  }
  if (field || row.length > 0) endRow();

  return rows;
}

/** Picks the delimiter that splits the first lines into the most even columns. */
function detectDelimiter(text: string): string {
  const sample = text.split('\n', 50).join('\n');
  let best: string = ',';
  let bestScore = 0;

  for (const delimiter of DELIMITERS) {
    const widths = parseDelimited(sample, delimiter).map((row) => row.length);
    const width = widths[0] ?? 0;
    if (width < 2) continue;
    const score = (widths.filter((w) => w === width).length / widths.length) * 100 + width;
    if (score > bestScore) {
      best = delimiter;
      bestScore = score;
    }
  }
  return best;
}

const toCell = (value: string): string =>
  value
    .trim()
    .split(/\r?\n/)
    .map((line) => escapeInline(line.replace(/\t/g, ' ')))
    .join('<br>');

/**
 * Converts delimited text to one or more markdown tables, repeating the header
 * on every page. Rows of uneven length are padded rather than dropped.
 *
 * @param text - Decoded file contents.
 * @param title - Document title.
 * @param extension - `.tsv` fixes the delimiter; anything else is detected,
 *   because spreadsheets in much of Europe write "CSV" with semicolons.
 */
export function delimitedToMarkdown(text: string, title: string, extension = ''): string {
  // Excel's own directive for naming the delimiter; not data.
  const body = text.replace(/^sep=.\r?\n/i, '');
  const rows = parseDelimited(body, extension === '.tsv' ? '\t' : detectDelimiter(body));
  if (rows.length === 0) return '';

  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const line = (row: string[]) =>
    `| ${Array.from({ length: width }, (_, i) => toCell(row[i] ?? '')).join(' | ')} |`;

  const [header, ...records] = rows;
  const head = `${line(header)}\n|${' --- |'.repeat(width)}`;
  const heading = `# ${escapeInline(title)}`;

  if (records.length <= ROWS_PER_PAGE) {
    return `${heading}\n\n${[head, ...records.map(line)].join('\n')}\n`;
  }

  const pages: string[] = [
    heading,
    `${records.length.toLocaleString('en')} rows, ${width} columns.`,
  ];
  for (let start = 0; start < records.length; start += ROWS_PER_PAGE) {
    const page = records.slice(start, start + ROWS_PER_PAGE);
    pages.push(
      `## Rows ${start + 1} to ${start + page.length}`,
      [head, ...page.map(line)].join('\n')
    );
  }
  return `${pages.join('\n\n')}\n`;
}
