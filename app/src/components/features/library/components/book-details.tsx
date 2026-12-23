import { Pencil, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import type { Book } from '../hooks/book';
import styles from './library.module.css';

/** More sections than this and boxes become slivers, so a plain bar is drawn. */
const MAX_TICKS = 32;

const minutes = (count: number): string => `${count} ${count === 1 ? 'minute' : 'minutes'}`;

function summarize({ sectionCount, status, minutes: total, minutesLeft }: Book): string {
  if (sectionCount === null) return `About ${minutes(total)} to read`;
  const sections = `${sectionCount} ${sectionCount === 1 ? 'section' : 'sections'}`;
  if (status === 'finished') return `${sections}, all read`;
  return status === 'new'
    ? `${sections}, about ${minutes(total)} to read`
    : `${sections}, about ${minutes(minutesLeft)} left`;
}

function describePlace({ status, currentIndex, sectionCount }: Book): string {
  if (status === 'new') return 'Nothing read yet.';
  if (status === 'finished') return 'You finished this one.';
  return sectionCount && sectionCount > 1
    ? `Your bookmark is in section ${currentIndex + 1} of ${sectionCount}.`
    : 'You have started this one.';
}

const ACTION_LABEL = {
  new: 'Start reading',
  reading: 'Keep reading',
  finished: 'Read again',
} as const;

/** One box per section: read, holding the bookmark, or still to come. */
const Progress: React.FC<{ book: Book }> = ({ book }) => {
  const count = book.sectionCount ?? 1;
  const isFinished = book.status === 'finished';

  if (count > MAX_TICKS) {
    const share = isFinished ? 1 : book.currentIndex / count;
    return (
      <div className="relative h-10 overflow-hidden rounded-md border-3 border-line">
        <div
          className="h-full bg-cyan transition-[width] duration-500"
          style={{ width: `${share * 100}%` }}
        />
        {book.status === 'reading' && (
          <div
            className="absolute inset-y-0 w-3 border-x-3 border-line bg-mark"
            style={{ left: `min(${share * 100}%, 100% - 12px)` }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex h-10 gap-1 sm:gap-1.5">
      {Array.from({ length: count }, (_, index) => {
        const isCurrent = book.status === 'reading' && index === book.currentIndex;
        const isRead = isFinished || book.readSections.has(index);
        return (
          <span
            key={index}
            className={cn(
              'min-w-0 flex-1 rounded-md border-3 border-line',
              isCurrent ? 'bg-mark' : isRead && 'bg-cyan',
              styles.tick
            )}
            style={{ '--index': index } as React.CSSProperties}
          />
        );
      })}
    </div>
  );
};

interface BookDetailsProps {
  book: Book;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
}

/** What there is to know about the picked-out book, and the way into it. */
const BookDetails: React.FC<BookDetailsProps> = ({ book, onOpen, onRename, onDelete }) => {
  const isLong = book.title.length > 60;

  return (
    <div className="flex flex-wrap gap-x-18 gap-y-8">
      <div
        key={book.id}
        className={cn('flex min-w-0 flex-[1_1_340px] flex-col items-start gap-4', styles.details)}
      >
        <h1
          dir="auto"
          className={cn(
            'line-clamp-4 max-w-full font-extrabold text-balance [overflow-wrap:anywhere]',
            isLong
              ? 'text-[clamp(26px,3vw,36px)] leading-[1.12]'
              : 'text-[clamp(34px,4.4vw,52px)] leading-[1.02]'
          )}
        >
          {book.title}
        </h1>
        <p className="text-[19px] text-muted-foreground">{summarize(book)}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Button variant="secondary" size="lg" onClick={onOpen}>
            {ACTION_LABEL[book.status]}
          </Button>
          <Button variant="ghost" size="icon" aria-label="Rename" title="Rename" onClick={onRename}>
            <Pencil className="size-5" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Delete" title="Delete" onClick={onDelete}>
            <Trash2 className="size-5" />
          </Button>
        </div>
      </div>
      <div className="min-w-0 flex-[1.3_1_300px]">
        <Progress key={book.id} book={book} />
        <p className="mt-3.5 mb-7 text-[17px] text-muted-foreground">{describePlace(book)}</p>
        <p className="rounded-xl border-3 border-dashed border-muted-foreground px-6 py-5 text-lg leading-snug max-sm:hidden">
          Drop files or a whole folder anywhere to put them on the shelf, or paste text with Ctrl+V.
        </p>
      </div>
    </div>
  );
};

export default BookDetails;
