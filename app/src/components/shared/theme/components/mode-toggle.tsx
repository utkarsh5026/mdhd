import { Moon, Sun } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { withTransition } from '@/lib/transition';
import { cn } from '@/lib/utils';

import { useThemeStore } from '../store/theme-store';

/**
 * Switches between Day and Night, spreading the new one out from the button.
 *
 * Labelled with the mode it leads to. On narrow screens only the icon shows.
 */
const ModeToggle: React.FC<{ className?: string }> = ({ className }) => {
  const { mode, setMode } = useThemeStore();
  const next = mode === 'day' ? 'night' : 'day';
  const Icon = next === 'night' ? Moon : Sun;

  return (
    <Button
      variant="outline"
      className={cn('bg-transparent max-sm:size-11 max-sm:p-0!', className)}
      aria-label={next === 'night' ? 'Switch to night' : 'Switch to day'}
      onClick={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        withTransition('mode', () => setMode(next), {
          x: box.left + box.width / 2,
          y: box.top + box.height / 2,
        });
      }}
    >
      <Icon strokeWidth={2.75} className="size-5" />
      <span className="max-sm:hidden">{next === 'night' ? 'Night' : 'Day'}</span>
    </Button>
  );
};

export default ModeToggle;
