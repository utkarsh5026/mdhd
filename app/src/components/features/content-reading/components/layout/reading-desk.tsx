import { ChevronDown } from 'lucide-react';
import { type RefObject, useEffect, useRef } from 'react';
import { type SwipeEventData, useSwipeable } from 'react-swipeable';

import Mascot from '@/components/shared/mascot/mascot';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { MarkdownMetadata, MarkdownSection } from '@/services/section/parsing';
import { readingMinutes } from '@/services/section/parsing';

import MetadataDisplay from './metadata-display';
import PageTurner from './page-turner';
import styles from './reading-desk.module.css';
import SectionTabs from './section-tabs';
import SectionText from './section-text';

/** Most page edges drawn under the open page, however many are left. */
const MAX_STACK = 8;
/** Share of the view a section's top has to pass to count as the one being read. */
const READING_LINE = 0.35;

const minutesLeft = (count: number): string =>
  `${count} ${count === 1 ? 'minute' : 'minutes'} left`;

/** Edges of the pages still to come, drawn as a run of hard shadows. */
const stackShadow = (count: number): string =>
  Array.from({ length: Math.min(count, MAX_STACK) }, (_, n) => {
    const depth = (n + 1) * 6;
    return `0 ${depth - 3}px 0 0 var(--background), 0 ${depth}px 0 0 var(--line)`;
  }).join(', ') || 'none';

/** A heading with nothing under it, which reads as a title page. */
const isTitleOnly = ({ content, level }: MarkdownSection): boolean =>
  level > 0 && !content.trim().includes('\n');

interface ReadingDeskProps {
  sections: MarkdownSection[];
  currentIndex: number;
  readSections: ReadonlySet<number>;
  /** Sections with a saved bookmark. */
  bookmarked?: ReadonlySet<number>;
  metadata: MarkdownMetadata | null;
  /** A page for each section, or all of them on one long page. */
  mode: 'card' | 'scroll';
  /** Shows the page and nothing around it. */
  isQuiet?: boolean;
  scrollRef: RefObject<HTMLDivElement | null>;
  onSelect: (index: number) => void;
  /** Opens the list of sections, for screens too narrow for tabs. */
  onShowSections: () => void;
  /** Called from the button that ends the last page. Without it there is none. */
  onFinish?: (button: HTMLElement) => void;
  /** Called as another section scrolls under the reading line. Scroll mode only. */
  onSectionVisible?: (index: number) => void;
  /** Called with 0–100 as the page scrolls. Scroll mode only. */
  onScrollProgress?: (progress: number) => void;
}

/**
 * An open book on the desk: the page, the pages left under it, the section tabs
 * at its edge and the mascot reading along.
 *
 * Takes everything as props, so a shared document can use it without a tab.
 */
const ReadingDesk: React.FC<ReadingDeskProps> = ({
  sections,
  currentIndex,
  readSections,
  bookmarked = new Set(),
  metadata,
  mode,
  isQuiet = false,
  scrollRef,
  onSelect,
  onShowSections,
  onFinish,
  onSectionVisible,
  onScrollProgress,
}) => {
  const pageRef = useRef<HTMLElement>(null);
  const isPaged = mode === 'card';
  const section = sections[currentIndex];
  const next = sections[currentIndex + 1];
  const remaining = isPaged ? sections.length - 1 - currentIndex : 0;
  const readShare = currentIndex / Math.max(1, sections.length - 1);

  // The scroll listener outlives any one render, so it reads these at call time.
  const latest = useRef({ currentIndex, onSectionVisible, onScrollProgress });
  useEffect(() => {
    latest.current = { currentIndex, onSectionVisible, onScrollProgress };
  });

  // Continuous reading picks up at the bookmark.
  useEffect(() => {
    const index = latest.current.currentIndex;
    if (isPaged || index === 0) return;
    scrollRef.current?.querySelector(`[data-section-index="${index}"]`)?.scrollIntoView();
  }, [isPaged, scrollRef]);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    let frame = 0;
    let reported = -1;

    const measure = () => {
      frame = 0;
      const { scrollTop, scrollHeight, clientHeight } = scroller;
      const range = scrollHeight - clientHeight;
      const share = range > 0 ? Math.min(1, scrollTop / range) : 0;
      scroller.style.setProperty('--progress', String(share));
      if (isPaged) return;

      const percent = Math.round(share * 100);
      if (percent !== reported) {
        reported = percent;
        latest.current.onScrollProgress?.(percent);
      }

      const line = scroller.getBoundingClientRect().top + clientHeight * READING_LINE;
      const parts = Array.from(scroller.querySelectorAll('[data-section-index]'));
      let index = parts.findIndex((part) => part.getBoundingClientRect().bottom > line);
      if (index === -1 || (range > 0 && scrollTop >= range - 2)) index = parts.length - 1;
      if (index !== latest.current.currentIndex) latest.current.onSectionVisible?.(index);
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(measure);
    };

    schedule();
    scroller.addEventListener('scroll', schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener('scroll', schedule);
    };
  }, [isPaged, scrollRef, sections]);

  const swipe =
    (step: 1 | -1) =>
    ({ event }: SwipeEventData) => {
      // Sideways movement on a table or code block is scrolling, not turning.
      if (!isPaged || (event.target as Element | null)?.closest?.('.no-swipe')) return;
      if (sections[currentIndex + step]) onSelect(currentIndex + step);
    };
  const swipeHandlers = useSwipeable({
    onSwipedLeft: swipe(1),
    onSwipedRight: swipe(-1),
    delta: 50,
    swipeDuration: 500,
  });

  if (!section) return null;

  return (
    <div className="relative isolate h-full">
      <div
        ref={scrollRef}
        className={cn('h-full overflow-x-hidden overflow-y-auto', isQuiet && 'pt-14')}
      >
        <div
          {...swipeHandlers}
          className={cn(
            'mx-auto flex items-start px-2.5 pt-2 pb-20 sm:px-[clamp(16px,4vw,40px)]',
            isQuiet ? 'max-w-[1000px]' : 'max-w-[1320px]'
          )}
        >
          {!isQuiet && (
            <aside className="sticky top-8 mr-7 hidden w-[140px] shrink-0 lg:block">
              <Mascot
                className="w-[130px]"
                look={{ x: -0.9 + readShare * 1.8, y: 0.3 + readShare * 0.6 }}
                hopKey={Math.floor((readSections.size / sections.length) * 4)}
              />
              <p className="mt-5 text-[26px] leading-[1.1] font-extrabold">
                {minutesLeft(readingMinutes(sections.slice(currentIndex)))}
              </p>
            </aside>
          )}

          <div className="min-w-0 flex-1">
            {!isQuiet && (
              <button
                type="button"
                onClick={onShowSections}
                className="relative z-1 -mb-[3px] ml-3 flex min-h-11 max-w-[calc(100%-24px)] items-center gap-2 rounded-t-xl border-3 border-b-0 border-line bg-tab px-4 text-base font-bold md:hidden"
              >
                <span className="shrink-0">
                  {currentIndex + 1} of {sections.length}
                </span>
                <span dir="auto" className="truncate font-medium">
                  {section.title}
                </span>
                <ChevronDown className="size-4 shrink-0" strokeWidth={3} />
              </button>
            )}

            <PageTurner
              index={currentIndex}
              isEnabled={isPaged}
              scrollRef={scrollRef}
              pageRef={pageRef}
            >
              <main
                ref={pageRef}
                tabIndex={-1}
                className="vt-book relative rounded-[6px_6px_14px_14px] border-3 border-line bg-background px-[clamp(17px,5vw,64px)] pt-[clamp(28px,5vw,56px)] pb-9 transition-[box-shadow] duration-300 outline-none md:rounded-[6px_0_14px_14px]"
                style={{ boxShadow: stackShadow(remaining) }}
              >
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 right-2 sm:right-6"
                >
                  <div className={cn('sticky top-0 w-2 bg-mark sm:w-3.5', styles.ribbon)} />
                </div>

                {metadata && (currentIndex === 0 || !isPaged) && (
                  <MetadataDisplay metadata={metadata} shownTitle={sections[0]?.title} />
                )}

                {isPaged ? (
                  <div
                    key={section.id}
                    className={cn(
                      'min-h-[46vh]',
                      isTitleOnly(section) && 'flex flex-col justify-center'
                    )}
                  >
                    <SectionText section={section} />
                  </div>
                ) : (
                  sections.map((part, index) => (
                    <div
                      key={part.id}
                      id={`section-${part.id}`}
                      data-section-index={index}
                      className={cn('pb-14', styles.section)}
                    >
                      <SectionText section={part} />
                    </div>
                  ))
                )}

                <div className="mt-8 flex items-center gap-3">
                  {isPaged && currentIndex > 0 && (
                    <Button
                      variant="outline"
                      size="lg"
                      className="text-lg"
                      onClick={() => onSelect(currentIndex - 1)}
                    >
                      Back
                    </Button>
                  )}
                  {isPaged && next ? (
                    <Button
                      size="lg"
                      className="ml-auto min-w-0 flex-1 text-start sm:flex-none sm:shrink text-lg leading-tight whitespace-normal"
                      onClick={() => onSelect(currentIndex + 1)}
                    >
                      <span dir="auto" className="line-clamp-2 [overflow-wrap:anywhere]">
                        Turn to {next.title}
                      </span>
                    </Button>
                  ) : (
                    onFinish && (
                      <Button
                        variant="secondary"
                        size="lg"
                        className="ml-auto min-w-0 flex-1 sm:flex-none sm:shrink text-lg leading-tight whitespace-normal"
                        onClick={(event) => onFinish(event.currentTarget)}
                      >
                        Finish and put it back
                      </Button>
                    )
                  )}
                </div>
              </main>
            </PageTurner>
          </div>

          {!isQuiet && sections.length > 1 && (
            <SectionTabs
              sections={sections}
              currentIndex={currentIndex}
              readSections={readSections}
              bookmarked={bookmarked}
              onSelect={onSelect}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default ReadingDesk;
