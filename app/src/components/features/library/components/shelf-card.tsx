import { type Book, formatReadingTime, summarizeShelf } from '../hooks/book';

interface ShelfCardProps {
  books: Book[];
}

/** A card standing at the end of the shelf, saying how much reading is on it. */
const ShelfCard: React.FC<ShelfCardProps> = ({ books }) => {
  const { minutesLeft, counts } = summarizeShelf(books);
  const isAllRead = counts.finished === books.length;
  const rows = [
    { label: 'Not started', count: counts.new },
    { label: 'Reading', count: counts.reading },
    { label: 'Finished', count: counts.finished },
  ];

  return (
    <aside
      aria-label="Reading on your shelf"
      className="w-[232px] rounded-t-xl border-3 border-b-0 border-line bg-background px-5 pt-5 pb-4"
    >
      <p className="text-[32px] leading-none font-extrabold">
        {isAllRead ? 'All read' : formatReadingTime(minutesLeft)}
      </p>
      <p className="mt-1.5 text-[17px] text-muted-foreground">
        {isAllRead ? 'Nothing left on the shelf' : 'left on your shelf'}
      </p>
      <dl className="mt-4 border-t-3 border-line pt-3 text-[17px]">
        {rows.map(({ label, count }) => (
          <div key={label} className="flex justify-between py-0.5">
            <dt>{label}</dt>
            <dd className="font-bold tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
};

export default ShelfCard;
