import {
  Bookmark,
  BookmarkCheck,
  ClipboardCopy,
  ClipboardList,
  FileText,
  Maximize,
  MoreHorizontal,
  Pause,
  Share2,
  Volume2,
} from 'lucide-react';
import { memo, useCallback, useState } from 'react';

import { useTTSContext } from '@/components/features/content-reading/context/tts-context';
import {
  useBookmarkActions,
  useIsCurrentSectionBookmarked,
  useReadingContent,
  useReadingCurrentSection,
} from '@/components/features/content-reading/hooks';
import { Button } from '@/components/ui/button';
import Icon from '@/components/ui/icon';
import {
  ListPopover,
  ListPopoverContent,
  ListPopoverGroup,
  ListPopoverItem,
  ListPopoverTrigger,
} from '@/components/ui/list-popover';

interface HeaderActionsMenuProps {
  onFullscreen: () => void;
  onPdfExport: () => void;
  onShare: () => void;
}

const HeaderActionsMenu: React.FC<HeaderActionsMenuProps> = memo(
  ({ onFullscreen, onPdfExport, onShare }) => {
    const isBookmarked = useIsCurrentSectionBookmarked();
    const { toggleBookmark } = useBookmarkActions();
    const tts = useTTSContext();
    const isNarrating = tts.ttsStatus === 'playing' || tts.ttsStatus === 'paused';
    const currentSection = useReadingCurrentSection();
    const { markdown } = useReadingContent();

    const [copiedSection, setCopiedSection] = useState(false);
    const [copiedAll, setCopiedAll] = useState(false);

    const copySection = useCallback(() => {
      if (!currentSection) return;
      navigator.clipboard.writeText(currentSection.content).then(() => {
        setCopiedSection(true);
        setTimeout(() => setCopiedSection(false), 2000);
      });
    }, [currentSection]);

    const copyAll = useCallback(() => {
      navigator.clipboard.writeText(markdown).then(() => {
        setCopiedAll(true);
        setTimeout(() => setCopiedAll(false), 2000);
      });
    }, [markdown]);

    return (
      <ListPopover>
        <ListPopoverTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            aria-label="More actions"
            className="bg-transparent"
          >
            <MoreHorizontal className="size-5" strokeWidth={2.75} />
          </Button>
        </ListPopoverTrigger>
        <ListPopoverContent align="end" title="Actions">
          <ListPopoverGroup>
            <ListPopoverItem icon={<Icon icon={Maximize} size="sm" />} onClick={onFullscreen}>
              Fullscreen
            </ListPopoverItem>
            {tts.isSupported && (
              <ListPopoverItem
                icon={
                  isNarrating ? (
                    <Icon icon={Pause} size="sm" className="text-primary" />
                  ) : (
                    <Icon icon={Volume2} size="sm" />
                  )
                }
                isActive={isNarrating}
                onClick={tts.togglePlayPause}
              >
                {tts.ttsStatus === 'playing'
                  ? 'Pause'
                  : tts.ttsStatus === 'paused'
                    ? 'Resume'
                    : 'Read aloud'}
              </ListPopoverItem>
            )}
          </ListPopoverGroup>
          <ListPopoverGroup className="mt-1 border-t-2 border-line pt-1">
            <ListPopoverItem
              icon={
                <Icon icon={ClipboardCopy} size="sm" className={copiedSection ? 'text-link' : ''} />
              }
              onClick={copySection}
              isActive={copiedSection}
            >
              {copiedSection ? 'Copied!' : 'Copy section'}
            </ListPopoverItem>
            <ListPopoverItem
              icon={
                <Icon icon={ClipboardList} size="sm" className={copiedAll ? 'text-link' : ''} />
              }
              onClick={copyAll}
              isActive={copiedAll}
            >
              {copiedAll ? 'Copied!' : 'Copy everything'}
            </ListPopoverItem>
          </ListPopoverGroup>
          <ListPopoverGroup className="mt-1 border-t-2 border-line pt-1">
            <ListPopoverItem icon={<Icon icon={FileText} size="sm" />} onClick={onPdfExport}>
              Export PDF
            </ListPopoverItem>
            <ListPopoverItem icon={<Icon icon={Share2} size="sm" />} onClick={onShare}>
              Share
            </ListPopoverItem>
          </ListPopoverGroup>
          <ListPopoverGroup className="mt-1 border-t-2 border-line pt-1">
            <ListPopoverItem
              icon={
                isBookmarked ? (
                  <Icon icon={BookmarkCheck} size="sm" className="text-mark" />
                ) : (
                  <Icon icon={Bookmark} size="sm" />
                )
              }
              isActive={isBookmarked}
              onClick={toggleBookmark}
            >
              {isBookmarked ? 'Remove bookmark' : 'Bookmark this section'}
            </ListPopoverItem>
          </ListPopoverGroup>
        </ListPopoverContent>
      </ListPopover>
    );
  }
);

HeaderActionsMenu.displayName = 'HeaderActionsMenu';

export default HeaderActionsMenu;
