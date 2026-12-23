/** Where a reader has got to in a book. */
type BookStatus = 'new' | 'reading' | 'finished';

/** A document as it stands on the shelf. */
export interface Book {
  /** Id of the stored file. */
  id: string;
  title: string;
  /** Storage path, shown when the title alone doesn't identify it. */
  path: string;
  /** Minutes the whole document takes to read. */
  minutes: number;
  /** Minutes left from the bookmark on. */
  minutesLeft: number;
  /** Section count, or `null` until the document has been looked into. */
  sectionCount: number | null;
  /** Section the bookmark is in. */
  currentIndex: number;
  readSections: ReadonlySet<number>;
  status: BookStatus;
}

/** Cover colours. All carry dark text, in both modes. */
const SPINE_COLORS = [
  '#25c5f3',
  '#ff8a7a',
  '#ffffff',
  '#ff9f45',
  '#8fd6a4',
  '#ffe48a',
  '#c9b6ff',
] as const;

function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  return value >>> 0;
}

/**
 * Cover colours for a row of books. Each keeps its own colour wherever it
 * stands, unless its neighbour has the same one.
 */
export function spineColors(ids: readonly string[]): string[] {
  const picked: number[] = [];
  for (const id of ids) {
    const own = hash(id) % SPINE_COLORS.length;
    picked.push(own === picked.at(-1) ? (own + 1) % SPINE_COLORS.length : own);
  }
  return picked.map((index) => SPINE_COLORS[index]);
}

/** Height of a spine as a share of the shelf, between 0.64 and 0.9. */
export const spineHeight = (id: string): number => 0.64 + ((hash(id) >>> 8) % 27) / 100;

/** Thickness of a spine in px. Longer reads are thicker, up to a point. */
export const spineWidth = (minutes: number): number =>
  Math.round(70 + Math.min(100, Math.sqrt(minutes) * 11));

/** Advance width of a character relative to a Latin letter. */
const charWidth = (char: string): number =>
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Extended_Pictographic}]/u.test(
    char
  )
    ? 1.9
    : 1;

/**
 * Shortens a title to what fits on a spine, ending in an ellipsis if it had to.
 *
 * Vertical text can't be line-clamped in CSS, so this works from measurements.
 *
 * @param title - The full title.
 * @param capacity - Room on the spine, in Latin letters.
 */
export function fitTitle(title: string, capacity: number): string {
  let used = 0;
  let fitted = '';
  // Whole graphemes, so an emoji or an accent is never cut in half.
  for (const { segment } of new Intl.Segmenter().segment(title)) {
    used += charWidth(segment);
    if (used > capacity) return `${fitted.trimEnd()}…`;
    fitted += segment;
  }
  return fitted;
}

/** What is on a shelf, added up. */
interface ShelfSummary {
  /** Minutes of reading left in every unfinished book. */
  minutesLeft: number;
  /** How many books are at each stage. */
  counts: Record<BookStatus, number>;
}

/** Adds up a shelf: the reading left on it and how many books are at each stage. */
export function summarizeShelf(books: readonly Book[]): ShelfSummary {
  const counts = { new: 0, reading: 0, finished: 0 };
  let minutesLeft = 0;
  for (const book of books) {
    counts[book.status] += 1;
    // A finished book keeps its bookmark, so it would still report time left.
    if (book.status !== 'finished') minutesLeft += book.minutesLeft;
  }
  return { minutesLeft, counts };
}

/** Reading time in short form: `45 min`, `2 hr 5 min`, and whole hours from ten up. */
export function formatReadingTime(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  if (minutes >= 600) return `${Math.round(minutes / 60)} hr`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} hr${rest ? ` ${rest} min` : ''}`;
}
