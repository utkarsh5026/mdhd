import { useCallback, useRef, useState } from 'react';

import ModeToggle from '@/components/shared/theme/components/mode-toggle';
import Avatar from '@/components/ui/avatar';
import type { MarkdownMetadata, MarkdownSection } from '@/services/section/parsing';

import { useControls } from '../../hooks/use-controls';
import { ReadingDesk } from '../layout';
import SectionsSheet from '../table-of-contents/sections-sheet';

const API_BASE = import.meta.env.VITE_API_URL || '';

interface ShareSectionReaderProps {
  sections: MarkdownSection[];
  metadata: MarkdownMetadata | null;
  sharerName: string | null;
  sharerAvatar: string | null;
}

/** A shared document: the same open book, without a shelf to put it back on. */
const ShareSectionReader: React.FC<ShareSectionReaderProps> = ({
  sections,
  metadata,
  sharerName,
  sharerAvatar,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [readSections, setReadSections] = useState(() => new Set([0]));
  const [isListOpen, setIsListOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const goTo = useCallback(
    (index: number) => {
      if (index < 0 || index >= sections.length) return;
      setCurrentIndex(index);
      setReadSections((read) => new Set(read).add(index));
    },
    [sections.length]
  );
  const goToNext = useCallback(() => goTo(currentIndex + 1), [goTo, currentIndex]);
  const goToPrevious = useCallback(() => goTo(currentIndex - 1), [goTo, currentIndex]);
  useControls({ goToNext, goToPrevious, scrollRef });

  return (
    <div className="flex h-dvh flex-col bg-desk">
      <header className="flex items-center gap-3 px-4 py-3 sm:px-[clamp(16px,4vw,48px)]">
        <strong className="text-[28px] leading-none font-extrabold">MDHD</strong>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {(sharerName ?? sharerAvatar) && (
            <>
              <Avatar
                name={sharerName ?? '?'}
                src={
                  sharerAvatar
                    ? `${API_BASE}/api/avatar?url=${encodeURIComponent(sharerAvatar)}`
                    : null
                }
                size="sm"
                className="bg-muted"
              />
              <span className="truncate text-lg">Shared by {sharerName ?? 'a reader'}</span>
            </>
          )}
        </div>
        <ModeToggle />
      </header>
      <div className="min-h-0 flex-1">
        <ReadingDesk
          sections={sections}
          currentIndex={currentIndex}
          readSections={readSections}
          metadata={metadata}
          mode="card"
          scrollRef={scrollRef}
          onSelect={goTo}
          onShowSections={() => setIsListOpen(true)}
        />
      </div>
      <SectionsSheet
        open={isListOpen}
        onOpenChange={setIsListOpen}
        sections={sections}
        currentIndex={currentIndex}
        readSections={readSections}
        onSelect={goTo}
      />
    </div>
  );
};

export default ShareSectionReader;
