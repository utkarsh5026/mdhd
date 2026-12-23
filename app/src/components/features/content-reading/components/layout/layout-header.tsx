import { FileText, List, type LucideIcon, Presentation, Search, Settings, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { TooltipButton } from '@/components/ui/tooltip-button';
import { cn } from '@/lib/utils';

interface HeaderProps {
  onExit: () => void;
  onSettings: () => void;
  onSearch: () => void;
  onPresent: () => void;
  onPdfExport: () => void;
  onToc: () => void;
  isVisible: boolean;
}

interface BarButtonProps {
  onClick: () => void;
  icon: LucideIcon;
  tooltip: string;
}

const BarButton: React.FC<BarButtonProps> = ({ onClick, icon: Icon, tooltip }) => (
  <TooltipButton
    tooltipText={tooltip}
    button={
      <Button variant="ghost" size="icon" onClick={onClick} aria-label={tooltip}>
        <Icon className="size-5" strokeWidth={2.5} />
      </Button>
    }
  />
);

/** The fullscreen reader's bar, which slides away while nothing is happening. */
const Header: React.FC<HeaderProps> = ({
  onExit,
  onSettings,
  onSearch,
  onPresent,
  onPdfExport,
  onToc,
  isVisible,
}) => (
  <header
    inert={!isVisible}
    className={cn(
      'flex items-center border-b-3 border-line bg-background px-2 py-1 transition-transform duration-300 ease-out sm:px-4',
      !isVisible && '-translate-y-full'
    )}
  >
    <BarButton onClick={onExit} icon={X} tooltip="Leave fullscreen" />
    <div className="flex-1" />
    <BarButton onClick={onToc} icon={List} tooltip="Sections" />
    <BarButton onClick={onSearch} icon={Search} tooltip="Search (Ctrl+F)" />
    <BarButton onClick={onPdfExport} icon={FileText} tooltip="Export to PDF" />
    <BarButton onClick={onPresent} icon={Presentation} tooltip="Present" />
    <BarButton onClick={onSettings} icon={Settings} tooltip="Reading settings" />
  </header>
);

export default Header;
