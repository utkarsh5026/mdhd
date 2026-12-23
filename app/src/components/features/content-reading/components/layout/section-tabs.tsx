import { useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';
import type { MarkdownSection } from '@/services/section/parsing';

import styles from './reading-desk.module.css';

interface SectionTabsProps {
  sections: MarkdownSection[];
  currentIndex: number;
  readSections: ReadonlySet<number>;
  bookmarked: ReadonlySet<number>;
  onSelect: (index: number) => void;
}

/** The index tabs down the right edge of the page, one for every section. */
const SectionTabs: React.FC<SectionTabsProps> = ({
  sections,
  currentIndex,
  readSections,
  bookmarked,
  onSelect,
}) => {
  const navRef = useRef<HTMLElement>(null);

  // Scrolls the list alone. `scrollIntoView` would take the page along.
  useEffect(() => {
    const nav = navRef.current;
    const tab = nav?.children[currentIndex] as HTMLElement | undefined;
    if (!nav || !tab) return;
    nav.scrollTo({
      top: tab.offsetTop - (nav.clientHeight - tab.offsetHeight) / 2,
      behavior: 'smooth',
    });
  }, [currentIndex]);

  return (
    <nav
      ref={navRef}
      aria-label="Sections"
      className="sticky top-5 z-1 -ml-[3px] hidden max-h-[calc(100dvh-7rem)] w-[200px] shrink-0 flex-col items-start gap-2 self-start overflow-y-auto pb-6 scrollbar-none md:flex"
    >
      {sections.map((section, index) => {
        const isCurrent = index === currentIndex;
        return (
          <button
            key={section.id}
            type="button"
            dir="auto"
            aria-current={isCurrent ? 'true' : undefined}
            title={section.title}
            onClick={() => onSelect(index)}
            className={cn(
              'relative flex min-h-[50px] shrink-0 items-center rounded-r-xl border-3 border-line px-3.5 py-1.5 text-start text-base leading-[1.15] font-bold -outline-offset-4',
              'transition-[width,background-color] duration-250 ease-out',
              isCurrent
                ? 'w-full border-l-background bg-background'
                : cn(
                    section.level > 2 ? 'w-[76%] hover:w-[84%]' : 'w-[84%] hover:w-[92%]',
                    readSections.has(index) ? 'bg-cyan' : 'bg-tab'
                  )
            )}
          >
            <span className="line-clamp-2 [overflow-wrap:anywhere]">{section.title}</span>
            {bookmarked.has(index) && (
              <span
                aria-label="Bookmarked"
                className={cn(
                  'absolute -top-[3px] right-2 h-5 w-2.5 border-2 border-line bg-mark',
                  styles.mark
                )}
              />
            )}
          </button>
        );
      })}
    </nav>
  );
};

export default SectionTabs;
