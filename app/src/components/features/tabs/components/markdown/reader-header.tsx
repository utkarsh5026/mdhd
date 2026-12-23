import { ArrowLeft } from 'lucide-react';

import ModeToggle from '@/components/shared/theme/components/mode-toggle';
import { Button } from '@/components/ui/button';

import HeaderActionsMenu from './header-actions-menu';

interface ReaderHeaderProps {
  title: string;
  onExit: () => void;
  onFullscreen: () => void;
  onPdfExport: () => void;
  onShare: () => void;
  /** Buttons the app shell adds. */
  actions: React.ReactNode;
}

/** The bar above an open book: the way back, its title, and what can be done with it. */
const ReaderHeader: React.FC<ReaderHeaderProps> = ({ title, onExit, actions, ...menu }) => (
  <header className="flex items-center gap-2 px-2.5 py-3 sm:gap-3 sm:px-[clamp(16px,4vw,48px)]">
    <Button variant="ghost" onClick={onExit} className="-ml-1 px-2 text-lg sm:-ml-3 sm:px-3">
      <ArrowLeft strokeWidth={3} className="size-5" />
      <span className="max-sm:sr-only">Back to shelf</span>
    </Button>
    <span dir="auto" title={title} className="min-w-0 flex-1 truncate text-lg">
      {title}
    </span>
    {actions}
    <HeaderActionsMenu {...menu} />
    <ModeToggle />
  </header>
);

export default ReaderHeader;
