import { useEffect } from 'react';

import { Header, LoadingState } from '@/components/features/content-reading/components/layout';
import ReadingCore from '@/components/features/content-reading/components/reading-core';
import { ReadingTabProvider } from '@/components/features/content-reading/context/reading-tab-context';
import {
  PresentationMode,
  usePresentationActions,
  usePresentationActive,
} from '@/components/features/presentation';
import { useKeyPress } from '@/hooks';

import { useTabById } from '../../store/hooks';
import { useTabsStore } from '../../store/tabs-store';

interface FullscreenMarkdownViewerProps {
  tabId: string;
  onExit: () => void;
}

/** The page by itself, with a header that hides. Escape or Back leaves it. */
const FullscreenMarkdownViewer: React.FC<FullscreenMarkdownViewerProps> = ({ tabId, onExit }) => {
  const tab = useTabById(tabId);
  const updateTabReadingState = useTabsStore((s) => s.updateTabReadingState);
  const isPresentationActive = usePresentationActive();
  const { startPresentation } = usePresentationActions();

  useKeyPress('Escape', () => {
    if (tab?.readingState.isZenMode) {
      updateTabReadingState(tabId, { isZenMode: false, zenControlsVisible: false });
    } else {
      onExit();
    }
  });

  useEffect(() => {
    window.history.pushState({ fullscreen: true }, '');
    window.addEventListener('popstate', onExit);
    return () => window.removeEventListener('popstate', onExit);
  }, [onExit]);

  const reading = tab?.readingState;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-desk">
      {reading?.sections.length ? (
        <ReadingTabProvider value={tabId}>
          <ReadingCore
            isQuiet
            header={(handlers) => (
              <Header {...handlers} onExit={onExit} onPresent={startPresentation} />
            )}
          />
          {isPresentationActive && (
            <PresentationMode
              sections={reading.sections}
              initialSlide={reading.currentIndex}
              onExit={onExit}
            />
          )}
        </ReadingTabProvider>
      ) : (
        <LoadingState />
      )}
    </div>
  );
};

export default FullscreenMarkdownViewer;
