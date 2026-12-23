/**
 * Turns the raw bytes of an unknown file into text, or decides that it isn't
 * text at all.
 *
 * `File.text()` always assumes UTF-8, which mangles two things people really
 * do have lying around: Notepad's "Unicode" files (UTF-16) and older Western
 * documents saved as Windows-1252, whose curly quotes and accents would all
 * come out as `�`.
 */

/** How much of a file is inspected when guessing. Enough to be sure, cheap on big files. */
const SAMPLE_BYTES = 64 * 1024;

/** Share of control characters above which a file is treated as binary. */
const MAX_CONTROL_RATIO = 0.02;

/** Leading bytes of formats that can otherwise pass for text early on. */
const BINARY_SIGNATURES: readonly (readonly number[])[] = [
  [0x25, 0x50, 0x44, 0x46, 0x2d], // %PDF-
  [0x50, 0x4b, 0x03, 0x04], // zip, and everything built on it
  [0xd0, 0xcf, 0x11, 0xe0], // OLE2, the old Office container
];

/** Encodings {@link decodeText} can settle on. */
type TextEncoding = 'utf-8' | 'utf-16le' | 'utf-16be' | 'windows-1252';

const startsWith = (bytes: Uint8Array, signature: readonly number[]): boolean =>
  signature.every((byte, index) => bytes[index] === byte);

/**
 * Spots UTF-16 that was saved without a byte-order mark: mostly-Latin text then
 * has a zero in every other byte, always on the same side.
 */
function detectBareUtf16(sample: Uint8Array): TextEncoding | null {
  if (sample.length < 4) return null;

  let evenZeros = 0;
  let oddZeros = 0;
  for (let i = 0; i < sample.length; i++) {
    if (sample[i] !== 0) continue;
    if (i % 2 === 0) evenZeros++;
    else oddZeros++;
  }

  const half = sample.length / 2;
  if (oddZeros > half * 0.4 && evenZeros < half * 0.05) return 'utf-16le';
  if (evenZeros > half * 0.4 && oddZeros < half * 0.05) return 'utf-16be';
  return null;
}

function detectEncoding(bytes: Uint8Array): TextEncoding {
  if (startsWith(bytes, [0xff, 0xfe])) return 'utf-16le';
  if (startsWith(bytes, [0xfe, 0xff])) return 'utf-16be';
  if (startsWith(bytes, [0xef, 0xbb, 0xbf])) return 'utf-8';

  const bare = detectBareUtf16(bytes.subarray(0, SAMPLE_BYTES));
  if (bare) return bare;

  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return 'utf-8';
  } catch {
    // Every byte sequence is valid Windows-1252, so it is the natural last
    // resort for text that isn't UTF-8.
    return 'windows-1252';
  }
}

/** Whether decoded text is mostly control characters, i.e. was never text. */
function isMostlyControl(text: string): boolean {
  const sample = text.slice(0, SAMPLE_BYTES);
  if (sample.length === 0) return false;

  let control = 0;
  for (let i = 0; i < sample.length; i++) {
    const code = sample.charCodeAt(i);
    if (code === 0) return true;
    // Tab, newline, form feed, carriage return and escape (terminal colour
    // codes in logs) are all normal in text files.
    const isBenign = code === 9 || code === 10 || code === 12 || code === 13 || code === 27;
    if (code < 32 && !isBenign) control++;
  }
  return control / sample.length > MAX_CONTROL_RATIO;
}

/**
 * Decodes a file's bytes, working out the encoding first.
 *
 * @param buffer - The whole file.
 * @returns The text without any byte-order mark, or `null` when the bytes are
 *   not text in any encoding this recognises.
 */
export function decodeText(buffer: ArrayBuffer): string | null {
  const bytes = new Uint8Array(buffer);
  if (BINARY_SIGNATURES.some((signature) => startsWith(bytes, signature))) return null;

  // TextDecoder strips the byte-order mark itself.
  const text = new TextDecoder(detectEncoding(bytes)).decode(bytes);
  return isMostlyControl(text) ? null : text;
}
