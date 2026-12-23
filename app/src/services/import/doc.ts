/**
 * Reads the text out of `.doc`, Word's binary format from before 2007.
 *
 * Only the text is recovered: styles in this format live in compressed property
 * runs that would take a full Word implementation to follow. Paragraphs, line
 * breaks and tables survive, and the plain-text converter then finds the
 * headings, so an old document is comfortably readable even though its bold and
 * italics are gone.
 *
 * Offsets are from Microsoft's [MS-DOC] specification.
 */
import { openContainer } from './container';
import { textToMarkdown } from './text';
import { DocumentConversionError } from './types';

/** `FibBase.wIdent` for every Word 97–2003 document. */
const WORD_MAGIC = 0xa5ec;
const FLAG_ENCRYPTED = 0x0100;
/** Which of the two table streams this document uses. */
const FLAG_TABLE_1 = 0x0200;

/** Offset of `ccpText`, the length of the main text (excluding footnotes, headers…). */
const CCP_TEXT = 0x004c;
/** Offset and length of the piece table inside the table stream. */
const FC_CLX = 0x01a2;
const LCB_CLX = 0x01a6;

/** Walks the piece table, which maps stretches of text to where their bytes live. */
function readPieces(word: Uint8Array, table: Uint8Array): string {
  const wordView = new DataView(word.buffer, word.byteOffset, word.byteLength);
  const tableView = new DataView(table.buffer, table.byteOffset, table.byteLength);

  const end = wordView.getUint32(FC_CLX, true) + wordView.getUint32(LCB_CLX, true);
  let pos = wordView.getUint32(FC_CLX, true);

  // Property modifiers come first; each is a 0x01 marker and a length to skip.
  while (pos < end && table[pos] === 0x01) pos += 3 + tableView.getUint16(pos + 1, true);
  if (table[pos] !== 0x02) throw new Error('No piece table');

  const count = (tableView.getUint32(pos + 1, true) - 4) / 12;
  const positions = pos + 5;
  const descriptors = positions + (count + 1) * 4;

  const latin = new TextDecoder('windows-1252');
  const utf16 = new TextDecoder('utf-16le');
  let text = '';

  for (let i = 0; i < count; i++) {
    const length =
      tableView.getUint32(positions + (i + 1) * 4, true) -
      tableView.getUint32(positions + i * 4, true);
    const location = tableView.getUint32(descriptors + i * 8 + 2, true);

    // Bit 30 marks a piece stored one byte per character, at half the offset.
    if (location & 0x40000000) {
      const start = (location & 0x3fffffff) / 2;
      text += latin.decode(word.subarray(start, start + length));
    } else {
      text += utf16.decode(word.subarray(location, location + length * 2));
    }
  }
  return text.slice(0, wordView.getUint32(CCP_TEXT, true));
}

/** Keeps a field's visible result and drops the instruction that produced it. */
function resolveFields(text: string): string {
  let result = '';
  // One entry per open field: whether we are past its separator.
  const fields: boolean[] = [];
  for (const char of text) {
    if (char === '\x13') fields.push(false);
    else if (char === '\x14') fields[fields.length - 1] = true;
    else if (char === '\x15') fields.pop();
    else if (fields.every(Boolean)) result += char;
  }
  return result;
}

/**
 * Turns Word's control characters into plain text, collecting table rows.
 *
 * Every cell ends with 0x07 and every row with one more, so an empty "cell"
 * straight after a cell mark closes the row.
 */
function toPlainText(raw: string): string {
  /* eslint-disable no-control-regex -- control characters are what is being removed */
  const text = resolveFields(raw)
    .replace(/\x0b/g, '\n')
    .replace(/[\x0c\x0e]/g, '\r')
    .replace(/\x1e/g, '-')
    .replace(/[\x00-\x06\x08\x0f-\x1d\x1f]/g, '');
  /* eslint-enable no-control-regex */

  return text
    .split('\r')
    .flatMap((paragraph) => {
      if (!paragraph.includes('\x07')) return [paragraph];
      const cells = paragraph.split('\x07');
      const rest = cells.pop() ?? '';
      const rows: string[] = [];
      let row: string[] = [];
      for (const cell of cells) {
        if (cell === '' && row.length > 0) {
          rows.push(row.join('   \t'));
          row = [];
        } else row.push(cell.replace(/\n/g, ' '));
      }
      if (row.length > 0) rows.push(row.join('   \t'));
      return [rows.join('\n'), rest];
    })
    .join('\n\n');
}

/**
 * Converts a legacy Word document to markdown.
 *
 * @param file - The `.doc` file.
 * @param title - Title to use when the document doesn't open with one.
 * @throws {DocumentConversionError} When the file is encrypted or isn't a Word
 *   document underneath.
 */
export async function docToMarkdown(file: File, title: string): Promise<string> {
  let encrypted = false;
  try {
    const read = await openContainer(await file.arrayBuffer());
    const word = read('WordDocument');
    if (!word || (word[0] | (word[1] << 8)) !== WORD_MAGIC) throw new Error('Not a Word document');

    const flags = word[0x0a] | (word[0x0b] << 8);
    encrypted = (flags & FLAG_ENCRYPTED) !== 0;
    if (encrypted) throw new Error('Encrypted');

    const table = read(flags & FLAG_TABLE_1 ? '1Table' : '0Table');
    if (!table) throw new Error('No table stream');

    return textToMarkdown(toPlainText(readPieces(word, table)), title);
  } catch (error) {
    throw new DocumentConversionError(
      file.name,
      encrypted
        ? 'This document is password protected. Remove the password in Word and try again.'
        : 'Could not read this old Word file. Opening it in Word or Google Docs and saving it as .docx will work.',
      error
    );
  }
}
