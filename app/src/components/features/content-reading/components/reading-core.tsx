import { lazy, Suspense, useCallback, useState } from 'react';

import SearchDialog from '@/components/features/content-reading/components/search/search-dialog';
import { ExportSnippetsProvider } from '@/components/features/image-export/context/export-snippets-context';
import { DocumentLinkProvider } from '@/components/features/markdown-render';

import TTSContext from '../context/tts-context';
import {
  useAnchorTracker,
  useProgressTracker,
  useReadingBookmarks,
  useReadingContent,
  useReadingNavigation,
  useReadingProgress,
  useReadingSections,
} from '../hooks';
import { useDocumentLinks } from '../hooks/use-document-links';
import { useReadingDialogs } from '../hooks/use-reading-dialogs';
import { useReadingInteractions } from '../hooks/use-reading-interactions';
import { useTTS } from '../hooks/use-tts';
import ReadingDesk from './layout/reading-desk';
import SwipeHint from './layout/swipe-hint';
import TTSControls from './layout/tts-controls';
import ReadingBackground from './reading-background';
import ResumeBanner from './resume-banner';
import SectionsSheet from './table-of-contents/sections-sheet';

const ReadingSettingsSheet = lazy(() =>
  import('@/components/features/settings').then((module) => ({
    default: module.ReadingSettingsSheet,
  }))
);

const PdfExportDialog = lazy(() =>
  import('@/components/features/pdf-export').then((module) => ({
    default: module.PdfExportDialog,
  }))
);

/** What a header can offer. Rendered inside the reading contexts. */
interface HeaderHandlers {
  onSettings: () => void;
  onSearch: () => void;
  onPdfExport: () => void;
  onToc: () => void;
  /** Goes false after a few seconds without interaction. */
  isVisible: boolean;
}

export interface ReadingCoreProps {
  /** Draws the header. It stands above the page, or floats over it when quiet. */
  header: (handlers: HeaderHandlers) => React.ReactNode;
  /** Shows the page alone, without tabs or mascot. */
  isQuiet?: boolean;
  /** Called from the button at the end of the last page. */
  onFinish?: (button: HTMLElement) => void;
}

/**
 * The reader for the tab in context, shared by the normal and fullscreen views.
 *
 * Connects {@link ReadingDesk} to the tab store and adds what floats over it:
 * narration, search, settings and the resume prompt.
 */
const ReadingCore: React.FC<ReadingCoreProps> = ({ header, isQuiet = false, onFinish }) => {
  const { readingMode, currentIndex } = useReadingNavigation();
  const sections = useReadingSections();
  const { metadata } = useReadingContent();
  const readSections = useReadingProgress();
  const bookmarks = useReadingBookmarks();

  const [searchOpen, setSearchOpen] = useState(false);
  const openSearch = useCallback(() => setSearchOpen(true), []);

  const {
    isControlsVisible,
    shouldShowControls,
    zenControlsVisible,
    isZenMode,
    scrollRef,
    handleInteraction,
    handleContentClick,
    handleContentDoubleClick,
    handleSelectCard,
    handleSectionVisible,
    handleScrollProgress,
  } = useReadingInteractions(openSearch);

  const {
    settingsOpen,
    pdfExportOpen,
    tocOpen,
    setSettingsOpen,
    setPdfExportOpen,
    setTocOpen,
    handleSettingsOpen,
    handlePdfExportOpen,
    handleTocOpen,
  } = useReadingDialogs(handleInteraction);

  const tts = useTTS();
  const documentLinks = useDocumentLinks();
  useProgressTracker();
  useAnchorTracker(scrollRef);

  const isBare = isQuiet || isZenMode;
  const headerNode = shouldShowControls
    ? header({
        onSettings: handleSettingsOpen,
        onSearch: openSearch,
        onPdfExport: handlePdfExportOpen,
        onToc: handleTocOpen,
        isVisible: isControlsVisible || zenControlsVisible,
      })
    : null;

  return (
    <TTSContext.Provider value={tts}>
      <DocumentLinkProvider value={documentLinks}>
        <ExportSnippetsProvider sections={sections}>
          <div
            className="relative flex h-full flex-col"
            onClick={handleContentClick}
            onDoubleClick={handleContentDoubleClick}
          >
            <ReadingBackground />
            {/* Before the desk, so a page in mid-turn passes over it. */}
            {isBare ? (
              <div className="absolute inset-x-0 top-0 z-50">{headerNode}</div>
            ) : (
              <div className="relative shrink-0">{headerNode}</div>
            )}

            <div className="relative min-h-0 flex-1">
              <ResumeBanner />
              <ReadingDesk
                sections={sections}
                currentIndex={currentIndex}
                readSections={readSections}
                bookmarked={new Set(bookmarks.map(({ sectionIndex }) => sectionIndex))}
                metadata={metadata}
                mode={readingMode}
                isQuiet={isBare}
                scrollRef={scrollRef}
                onSelect={handleSelectCard}
                onShowSections={handleTocOpen}
                onFinish={onFinish}
                onSectionVisible={handleSectionVisible}
                onScrollProgress={handleScrollProgress}
              />
              {readingMode === 'card' && <SwipeHint />}
              {shouldShowControls && (
                <TTSControls className="absolute bottom-5 left-1/2 z-40 -translate-x-1/2" />
              )}
            </div>

            <SectionsSheet
              open={tocOpen}
              onOpenChange={setTocOpen}
              sections={sections}
              currentIndex={currentIndex}
              readSections={readSections}
              onSelect={handleSelectCard}
            />

            {settingsOpen && (
              <Suspense fallback={null}>
                <ReadingSettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
              </Suspense>
            )}

            {pdfExportOpen && (
              <Suspense fallback={null}>
                <PdfExportDialog
                  open={pdfExportOpen}
                  onOpenChange={setPdfExportOpen}
                  title={(metadata?.title as string) ?? sections[0]?.title ?? 'Document'}
                  sections={sections}
                  metadata={metadata}
                />
              </Suspense>
            )}

            <SearchDialog
              open={searchOpen}
              onOpenChange={setSearchOpen}
              sections={sections}
              onSelectSection={handleSelectCard}
            />
          </div>
        </ExportSnippetsProvider>
      </DocumentLinkProvider>
    </TTSContext.Provider>
  );
};

export default ReadingCore;
