import { useState } from 'react';

import { LoadingState } from '@/components/features/content-reading/components/layout';
import ReadingCore from '@/components/features/content-reading/components/reading-core';
import { ReadingTabProvider } from '@/components/features/content-reading/context/reading-tab-context';

import { useTabById } from '../../store/hooks';
import ReaderHeader from './reader-header';
import ShareModal from './share-modal';

interface InlineMarkdownViewerProps {
  tabId: string;
  onEnterFullscreen: () => void;
  onExit: () => void;
  onFinish: (button: HTMLElement) => void;
  /** Buttons the app shell adds to the header. */
  actions: React.ReactNode;
}

/** The normal reading view: an open book under a header. */
const InlineMarkdownViewer: React.FC<InlineMarkdownViewerProps> = ({
  tabId,
  onEnterFullscreen,
  onExit,
  onFinish,
  actions,
}) => {
  const tab = useTabById(tabId);
  const [shareOpen, setShareOpen] = useState(false);

  if (!tab?.readingState.sections.length) return <LoadingState />;

  const { sections, metadata } = tab.readingState;
  const named = typeof metadata?.title === 'string' ? metadata.title : '';
  const title = named || (sections[0].level > 0 ? sections[0].title : tab.title);

  return (
    <ReadingTabProvider value={tabId}>
      <ReadingCore
        onFinish={onFinish}
        header={({ onPdfExport }) => (
          <ReaderHeader
            title={title}
            onExit={onExit}
            onFullscreen={onEnterFullscreen}
            onPdfExport={onPdfExport}
            onShare={() => setShareOpen(true)}
            actions={actions}
          />
        )}
      />
      <ShareModal tab={tab} open={shareOpen} onOpenChange={setShareOpen} />
    </ReadingTabProvider>
  );
};

export default InlineMarkdownViewer;
