import { useEffect, useRef } from 'react';

import Mascot from '@/components/shared/mascot/mascot';
import { useMobile } from '@/hooks';
import { cn } from '@/lib/utils';

import { type Book, fitTitle, spineColors, spineHeight, spineWidth } from '../hooks/book';
import { useLibraryStore } from '../store/library-store';
import styles from './library.module.css';

/** Font size of a spine title and the room one Latin letter takes, in px. */
const TITLE_SIZE = 18;
const LETTER_ADVANCE = 9.4;

interface SpineProps {
  book: Book;
  color: string;
  index: number;
  isSelected: boolean;
  isNew: boolean;
  /** Room for a full-height book, in px. */
  shelfHeight: number;
  onPick: () => void;
}

const Spine: React.FC<SpineProps> = ({
  book,
  color,
  index,
  isSelected,
  isNew,
  shelfHeight,
  onPick,
}) => {
  const ref = useRef<HTMLButtonElement>(null);
  const width = spineWidth(book.minutes);
  const height = spineHeight(book.id) * 100;
  const progress =
    book.status === 'finished' ? 1 : book.currentIndex / Math.max(1, book.sectionCount ?? 1);

  // Rows that fit beside the ribbon, times letters down the spine.
  const rows = Math.floor((width - 30) / (TITLE_SIZE * 1.1));
  const lettersPerRow = Math.floor(((height / 100) * shelfHeight - 76) / LETTER_ADVANCE);
  const title = fitTitle(book.title, rows * lettersPerRow * (rows > 1 ? 0.86 : 1));

  useEffect(() => {
    if (isSelected) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [isSelected]);

  return (
    <button
      ref={ref}
      type="button"
      data-book={book.id}
      aria-current={isSelected}
      aria-label={book.title}
      title={book.title}
      onClick={onPick}
      className={cn(
        'relative flex shrink-0 items-center justify-center rounded-t-[7px] border-3 border-b-0 border-[#16130f] pt-6 pb-10 text-[#16130f]',
        styles.book,
        isNew && styles.dropped,
        isSelected && 'vt-book'
      )}
      style={
        {
          width,
          height: `${height + (isSelected ? 8 : 0)}%`,
          background: color,
          '--spine': color,
          '--index': index,
        } as React.CSSProperties
      }
    >
      <span aria-hidden className="absolute inset-x-0 top-[11px] h-[3px] bg-[#16130f]" />
      <span aria-hidden className="absolute inset-x-0 bottom-[30px] h-[3px] bg-[#16130f]" />
      <span
        dir="auto"
        className="max-h-full overflow-hidden text-center font-bold [overflow-wrap:anywhere] [writing-mode:vertical-rl]"
        style={{ fontSize: TITLE_SIZE, lineHeight: 1.1, maxWidth: width - 28 }}
      >
        {title}
      </span>
      {book.status !== 'new' && (
        <span
          aria-hidden
          className={cn(
            'absolute -top-[3px] right-1.5 w-[13px] border-3 border-[#16130f] bg-mark',
            styles.ribbon
          )}
          style={{ height: `${10 + 62 * progress}%` }}
        />
      )}
    </button>
  );
};

interface ShelfProps {
  books: Book[];
  selectedId: string;
  /** Called when the book already picked out is pressed again. */
  onOpen: () => void;
  /** Something is being dragged over the window. */
  isDropping: boolean;
}

/** The row of spines, with the mascot sitting at the end of it. */
const Shelf: React.FC<ShelfProps> = ({ books, selectedId, onOpen, isDropping }) => {
  const { newIds, select } = useLibraryStore();
  const { isPhone } = useMobile();
  const listRef = useRef<HTMLDivElement>(null);
  const colors = spineColors(books.map(({ id }) => id));
  const selectedIndex = books.findIndex(({ id }) => id === selectedId);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, Home: -books.length, End: books.length }[
      event.key
    ];
    if (!step) return;
    event.preventDefault();
    const target = books[Math.min(books.length - 1, Math.max(0, selectedIndex + step))];
    select(target.id);
    listRef.current?.querySelector<HTMLElement>(`[data-book="${target.id}"]`)?.focus();
  };

  return (
    <section
      aria-label="Your shelf"
      className="mx-auto flex h-[300px] w-full max-w-[1280px] items-end gap-6 md:h-[384px] sm:px-[clamp(16px,4vw,48px)]"
    >
      <div
        ref={listRef}
        onKeyDown={handleKeyDown}
        className="flex h-full min-w-0 flex-1 items-end gap-[7px] overflow-x-auto overflow-y-hidden px-4 pt-6 scrollbar-none sm:px-1"
      >
        {books.map((book, index) => (
          <Spine
            key={book.id}
            book={book}
            color={colors[index]}
            index={index}
            isSelected={book.id === selectedId}
            isNew={newIds.has(book.id)}
            shelfHeight={isPhone ? 276 : 360}
            onPick={() => (book.id === selectedId ? onOpen() : select(book.id))}
          />
        ))}
      </div>
      <div className="hidden shrink-0 md:block">
        <Mascot
          className="w-[190px]"
          look={{ x: -1 + Math.min(selectedIndex, 9) * 0.16, y: 0.5 }}
          surprised={isDropping}
          hopKey={Array.from(newIds).join()}
        />
      </div>
    </section>
  );
};

export default Shelf;
