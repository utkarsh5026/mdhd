import { useEffect } from 'react';

import SearchPanel from '@/components/features/content-reading/components/search/search-panel';
import SnippetsPanel from '@/components/features/content-reading/components/snippets/snippets-panel';
import BookmarksPanel from '@/components/features/file-explorer/components/bookmarks-panel';
import FilesPanel from '@/components/features/file-explorer/components/files-panel';
import OutlinePanel from '@/components/features/file-explorer/components/outline-panel';
import { MarkdownStylePanel } from '@/components/features/markdown-style';
import { SettingsPanel } from '@/components/features/settings';
import { WhatsNewTrigger } from '@/components/features/whats-new';
import { BottomSheet, BottomSheetContent, BottomSheetTitle } from '@/components/ui/bottom-sheet';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useLocalStorage, useMobile } from '@/hooks';
import { cn } from '@/lib/utils';
import type { StoredFile } from '@/services/indexeddb';

import SyncIndicator from './sync-indicator';

const ACTIVE_PANEL_KEY = 'mdhd-sidebar-panel';

/** The panels, in order. `needsBook` ones have nothing to show at the shelf. */
const PANELS = [
  { id: 'outline', label: 'Outline', needsBook: true },
  { id: 'search', label: 'Search', needsBook: false },
  { id: 'bookmarks', label: 'Bookmarks', needsBook: true },
  { id: 'snippets', label: 'Snippets', needsBook: true },
  { id: 'files', label: 'Files', needsBook: false },
  { id: 'style', label: 'Style', needsBook: false },
  { id: 'settings', label: 'Settings', needsBook: false },
] as const;

interface ToolsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Whether a document is open, which is what most tools work on. */
  isReading: boolean;
  onFileSelect: (file: StoredFile) => void;
}

/**
 * Everything that isn't reading or the shelf, in a drawer that stays shut until
 * asked for. Other features open it at a panel with an `mdhd:activate-panel`
 * event whose detail is the panel id.
 */
const ToolsDrawer: React.FC<ToolsDrawerProps> = ({
  open,
  onOpenChange,
  isReading,
  onFileSelect,
}) => {
  const { isMobile } = useMobile();
  const { storedValue: storedPanel, setValue: setPanel } = useLocalStorage<string | null>(
    ACTIVE_PANEL_KEY,
    'outline'
  );
  const panels = PANELS.filter(({ needsBook }) => isReading || !needsBook);
  const active = (panels.find(({ id }) => id === storedPanel) ?? panels[0]).id;

  useEffect(() => {
    const show = (event: Event) => {
      setPanel((event as CustomEvent<string>).detail);
      onOpenChange(true);
    };
    globalThis.addEventListener('mdhd:activate-panel', show);
    return () => globalThis.removeEventListener('mdhd:activate-panel', show);
  }, [setPanel, onOpenChange]);

  const renderPanel = () => {
    switch (active) {
      case 'outline':
        return <OutlinePanel />;
      case 'search':
        return <SearchPanel />;
      case 'bookmarks':
        return <BookmarksPanel />;
      case 'snippets':
        return <SnippetsPanel />;
      case 'files':
        return (
          <FilesPanel
            onFileSelect={(file) => {
              onFileSelect(file);
              onOpenChange(false);
            }}
          />
        );
      case 'style':
        return <MarkdownStylePanel />;
      case 'settings':
        return <SettingsPanel />;
    }
  };

  const body = (
    <>
      <div role="tablist" aria-label="Tools" className="flex flex-wrap gap-1.5 px-4 pb-3">
        {panels.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={id === active}
            onClick={() => setPanel(id)}
            className={cn(
              'min-h-10 rounded-lg border-2 px-3 text-base font-bold transition-colors',
              id === active ? 'border-line bg-cyan' : 'border-transparent hover:bg-accent'
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        // The panels were made for a narrow sidebar. There is room here for type
        // that can be read without leaning in.
        className="flex min-h-0 flex-1 flex-col overflow-y-auto border-t-3 border-line [--text-xs:0.9375rem] [--text-sm:1rem]"
      >
        {renderPanel()}
      </div>
      <div className="flex items-center gap-1 border-t-3 border-line px-3 py-1.5">
        <WhatsNewTrigger />
        <SyncIndicator />
        <a
          href="https://github.com/utkarsh5026/mdhd"
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto px-2 py-2 text-base text-link underline underline-offset-4"
        >
          GitHub
        </a>
      </div>
    </>
  );

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={onOpenChange}>
        <BottomSheetContent
          aria-describedby={undefined}
          className="flex h-[85dvh] flex-col overflow-hidden px-0 pb-0"
        >
          <BottomSheetTitle className="sr-only">Tools</BottomSheetTitle>
          {body}
        </BottomSheetContent>
      </BottomSheet>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent aria-describedby={undefined} className="gap-0 sm:max-w-[420px]">
        <SheetTitle className="px-5 pt-4 pb-3 text-2xl font-extrabold">Tools</SheetTitle>
        {body}
      </SheetContent>
    </Sheet>
  );
};

export default ToolsDrawer;
