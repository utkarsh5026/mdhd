import { toPng } from 'html-to-image';
import { Maximize2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';

import { BottomSheet, BottomSheetContent, BottomSheetTitle } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import ExportContextMenu from '@/components/ui/export-context-menu';
import { useIsTouch, useToggle } from '@/hooks';
import { cn } from '@/lib/utils';
import { download, getNearestHeading, toFilename } from '@/utils/download';
import { hasSelectionWithin } from '@/utils/selection';

function extractRows(container: HTMLElement): string[][] {
  const rows = Array.from(container.querySelectorAll('tr'));
  return rows.map((row) =>
    Array.from(row.querySelectorAll('th, td')).map((cell) => cell.textContent ?? '')
  );
}

/**
 * Whether a scrolling element has more than it can show, and in which direction.
 */
function useOverflow(ref: React.RefObject<HTMLElement | null>) {
  const [overflow, setOverflow] = useState({ isOverflowing: false, isAtEnd: true });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const measure = () => {
      const { scrollWidth, clientWidth, scrollHeight, clientHeight, scrollLeft } = element;
      const isOverflowing = scrollWidth > clientWidth + 1 || scrollHeight > clientHeight + 1;
      const isAtEnd = scrollLeft + clientWidth >= scrollWidth - 2;
      setOverflow((previous) =>
        previous.isOverflowing === isOverflowing && previous.isAtEnd === isAtEnd
          ? previous
          : { isOverflowing, isAtEnd }
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener('scroll', measure, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener('scroll', measure);
    };
  }, [ref]);

  return overflow;
}

const TABLE_CLASSES =
  'w-full border-separate border-spacing-0 font-(family-name:--font-ui) text-[17px] leading-snug';

/** Things inside a cell that answer a click themselves. */
const INTERACTIVE_SELECTOR = 'a, button, input, summary, video, audio';

/**
 * A table that keeps to its page whatever is in it.
 *
 * Wide ones scroll sideways, long ones scroll under a header that stays put,
 * and any of them opens over the whole window from its corner button or a click,
 * as code blocks do. Right-clicking offers PNG, CSV and Excel copies.
 */
const TableWrapper: React.FC<React.ComponentPropsWithoutRef<'table'>> = (props) => {
  const tableRef = useRef<HTMLTableElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { state: sheetOpen, setTrue: openSheet, set: setSheetOpen } = useToggle();
  const { isOverflowing, isAtEnd } = useOverflow(scrollRef);
  const isTouch = useIsTouch();
  const title = () => getNearestHeading(tableRef.current) || 'Table';

  /** Opens the table, unless the click was on a link or ended a text selection. */
  const handleTableClick = (event: React.MouseEvent<HTMLTableElement>) => {
    if ((event.target as Element).closest(INTERACTIVE_SELECTOR)) return;
    if (hasSelectionWithin(tableRef.current)) return;
    openSheet();
  };

  const exportItems = [
    {
      label: 'Image',
      description: 'PNG · 2× resolution',
      onSelect: async () => {
        const el = tableRef.current;
        if (!el) return;
        try {
          const backgroundColor = getComputedStyle(document.documentElement)
            .getPropertyValue('--background')
            .trim();
          const dataUrl = await toPng(el, { pixelRatio: 2, backgroundColor });
          download(dataUrl, toFilename(getNearestHeading(el), 'png', 'table'));
        } catch (err) {
          console.error('[TableRender] image export failed', err);
        }
      },
    },
    {
      label: 'CSV',
      description: 'Comma-separated',
      onSelect: () => {
        const el = tableRef.current;
        if (!el) return;
        const csv = extractRows(el)
          .map((row) =>
            row
              .map((cell) => {
                const escaped = cell.replace(/"/g, '""');
                return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped;
              })
              .join(',')
          )
          .join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        download(
          URL.createObjectURL(blob),
          toFilename(getNearestHeading(el), 'csv', 'table'),
          true
        );
      },
    },
    {
      label: 'Excel',
      description: '.xlsx spreadsheet',
      onSelect: () => {
        const el = tableRef.current;
        if (!el) return;
        const ws = XLSX.utils.aoa_to_sheet(extractRows(el));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Table');
        XLSX.writeFile(wb, toFilename(getNearestHeading(el), 'xlsx', 'table'));
      },
    },
  ];

  return (
    <div data-wide className="my-7">
      <ExportContextMenu title="Export table" items={exportItems}>
        <div className="overflow-hidden rounded-xl border-3 border-line">
          {/* A strip of its own, so the button never covers a column's name. */}
          <div
            className={cn(
              'flex items-center justify-end bg-tab px-1.5',
              // On touch the corner itself belongs to the export menu's button.
              isTouch ? 'h-10 pr-11' : 'h-8'
            )}
          >
            <Button
              variant="ghost"
              size="sm"
              onClick={openSheet}
              aria-label="Expand table"
              title="Expand"
              className="h-7 w-8 px-0"
            >
              <Maximize2 className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
          <div className="relative">
            <div
              ref={scrollRef}
              // Focusable so the keyboard can scroll it, and keeps those keys.
              tabIndex={isOverflowing ? 0 : undefined}
              role={isOverflowing ? 'region' : undefined}
              aria-label={isOverflowing ? 'Table, scrollable' : undefined}
              data-keys
              className={cn(
                'max-h-[min(70vh,640px)] overflow-auto -outline-offset-3',
                isOverflowing && 'no-swipe'
              )}
            >
              <table
                {...props}
                ref={tableRef}
                onClick={handleTableClick}
                className={TABLE_CLASSES}
              />
            </div>
            {!isAtEnd && (
              // A torn-off edge: there are more columns this way.
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-0 border-r-8 border-dotted border-line"
              />
            )}
          </div>
        </div>
      </ExportContextMenu>

      <BottomSheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <BottomSheetContent
          aria-describedby={undefined}
          className="flex h-[92dvh] flex-col overflow-hidden sm:h-[92dvh] md:h-[92dvh]"
        >
          <BottomSheetTitle className="line-clamp-2">{title()}</BottomSheetTitle>
          <div className="mt-4 min-h-0 flex-1 overflow-auto rounded-xl border-3 border-line">
            <table {...props} className={TABLE_CLASSES} />
          </div>
        </BottomSheetContent>
      </BottomSheet>
    </div>
  );
};

/** Wraps at words, and inside them only when one alone is wider than a column. */
const CELL_CLASSES =
  'min-w-[6.5rem] sm:min-w-[8rem] max-w-[24rem] px-3.5 py-2.5 align-top [overflow-wrap:anywhere] [&:not(:last-child)]:border-r-2 border-line/25';

const Header: React.FC<React.ComponentPropsWithoutRef<'th'>> = (props) => (
  <th
    {...props}
    dir="auto"
    className={cn(
      CELL_CLASSES,
      'sticky top-0 z-1 border-b-3 border-b-line bg-tab font-bold',
      // Alignment set in the document arrives as an inline style and wins.
      'text-start'
    )}
  />
);

const Cell: React.FC<React.ComponentPropsWithoutRef<'td'>> = (props) => (
  <td {...props} dir="auto" className={CELL_CLASSES} />
);

const Row: React.FC<React.ComponentPropsWithoutRef<'tr'>> = (props) => (
  <tr {...props} className="even:bg-muted" />
);

/** The table elements, for the renderer's component map. */
export const tableComponents = { table: TableWrapper, th: Header, td: Cell, tr: Row };
