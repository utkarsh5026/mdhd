import { SlidersHorizontal } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';

import { useFileStoreActions } from '@/components/features/file-explorer';
import { Library, useLibraryStore, useOpenBook } from '@/components/features/library';
import {
  InlineMarkdownViewer,
  useActiveTab,
  useGlobalPasteToTab,
  usePasteTabShortcut,
  useShowEmptyState,
  useTabsActions,
} from '@/components/features/tabs';
import OfflineIndicator from '@/components/shared/offline-indicator';
import { Button } from '@/components/ui/button';
import { LoadingFallback, ReactErrorBoundary } from '@/components/utils';
import { useFileDrop } from '@/hooks';
import { throwConfetti } from '@/lib/confetti';
import { withTransition } from '@/lib/transition';
import { migratePastesToFiles } from '@/services/indexeddb/migrate-pastes';
import { tabSync } from '@/services/tabs';

import ToolsDrawer from './tools-drawer';
import UserMenu from './user-menu';

const FullscreenMarkdownViewer = lazy(
  () => import('@/components/features/tabs/components/markdown/fullscreen-markdown-viewer')
);

/** The app: either the shelf or an open book, with the tools in a drawer. */
const Homepage: React.FC = () => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isToolsOpen, setIsToolsOpen] = useState(false);
  const activeTab = useActiveTab();
  const showShelf = useShowEmptyState();
  const { setShowEmptyState, updateTabReadingState } = useTabsActions();
  const { initialize, handleDrop } = useFileStoreActions();
  const { select, welcome } = useLibraryStore();
  const openBook = useOpenBook();

  // A tab without a file is one the old editor left behind, with nothing in it.
  const book = !showShelf && (activeTab?.content || activeTab?.sourceFileId) ? activeTab : null;

  useEffect(() => {
    migratePastesToFiles().finally(() => {
      void initialize();
      tabSync.start();
    });
  }, [initialize]);

  usePasteTabShortcut();
  useGlobalPasteToTab();

  const isDropping = useFileDrop((items) => {
    void handleDrop(items).then((files) => {
      if (files.length === 0) return;
      welcome(files.map(({ id }) => id));
      setIsFullscreen(false);
      setShowEmptyState(true);
    });
  });

  const returnToShelf = () => {
    if (book?.sourceFileId) select(book.sourceFileId);
    withTransition('book', () => setShowEmptyState(true));
  };

  const finish = (button: HTMLElement) => {
    if (!book) return;
    const { left, top, width } = button.getBoundingClientRect();
    throwConfetti(left + width / 2, top);
    updateTabReadingState(book.id, { isFinished: true });
    returnToShelf();
  };

  const exitFullscreen = useCallback(() => setIsFullscreen(false), []);

  const toolsButton = (
    <Button
      variant="outline"
      className="bg-transparent max-sm:size-11 max-sm:p-0!"
      aria-label="Tools"
      onClick={() => setIsToolsOpen(true)}
    >
      <SlidersHorizontal strokeWidth={2.75} className="size-5 sm:hidden" />
      <span className="max-sm:hidden">Tools</span>
    </Button>
  );

  if (book && isFullscreen) {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <FullscreenMarkdownViewer tabId={book.id} onExit={exitFullscreen} />
      </Suspense>
    );
  }

  return (
    <div className="h-dvh overflow-hidden bg-desk">
      <OfflineIndicator />
      <ReactErrorBoundary>
        {book ? (
          <InlineMarkdownViewer
            key={book.id}
            tabId={book.id}
            onEnterFullscreen={() => setIsFullscreen(true)}
            onExit={returnToShelf}
            onFinish={finish}
            actions={toolsButton}
          />
        ) : (
          <Library
            isDropping={isDropping}
            actions={
              <>
                <UserMenu />
                {toolsButton}
              </>
            }
          />
        )}
      </ReactErrorBoundary>

      <ToolsDrawer
        open={isToolsOpen}
        onOpenChange={setIsToolsOpen}
        isReading={book !== null}
        onFileSelect={({ id, name }) => void openBook({ id, title: name, status: 'reading' })}
      />

      {isDropping && (
        <div className="pointer-events-none fixed inset-3 z-300 flex items-end justify-center rounded-2xl border-4 border-dashed border-line pb-10">
          <p className="animate-in rounded-xl border-3 border-line bg-cyan px-6 py-3 text-2xl font-extrabold duration-200 zoom-in-90">
            Let go to put it on the shelf
          </p>
        </div>
      )}
    </div>
  );
};

export default Homepage;
