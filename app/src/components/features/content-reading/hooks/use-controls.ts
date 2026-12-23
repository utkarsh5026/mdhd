import { useCallback, useEffect, useRef, useState } from 'react';

const CONTROLS_TIMEOUT = 4000;
/** How far an arrow key scrolls, in px. */
const LINE_STEP = 90;
/** Share of the view a press of Space scrolls. */
const PAGE_STEP = 0.85;

/** Elements that need the keys for themselves. */
const KEYS_TAKEN =
  'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"], [role="slider"], [role="tablist"], [data-keys]';

interface UseControlsProps {
  goToNext: () => void;
  goToPrevious: () => void;
  readingMode?: 'card' | 'scroll';
  onSearch?: () => void;
  scrollRef: React.RefObject<HTMLElement | null>;
}

/**
 * Keyboard reading, and the visibility of controls that hide themselves.
 *
 * Left and Right turn the page. Up, Down and Space move within it first and
 * turn it only at the end, on a fresh press, so holding a key never skips
 * something unread.
 */
export const useControls = ({
  goToNext,
  goToPrevious,
  readingMode = 'card',
  onSearch,
  scrollRef,
}: UseControlsProps) => {
  const [isControlsVisible, setIsControlsVisible] = useState(true);
  const controlsTimeoutRef = useRef<number>(0);

  const handleInteraction = useCallback(() => {
    clearTimeout(controlsTimeoutRef.current);
    setIsControlsVisible(true);
    controlsTimeoutRef.current = window.setTimeout(
      () => setIsControlsVisible(false),
      CONTROLS_TIMEOUT
    );
  }, []);

  useEffect(() => {
    const isPaged = readingMode === 'card';

    /** Scrolls the page, or turns it if there is nowhere left to scroll. */
    const move = (event: KeyboardEvent, distance: number) => {
      const scroller = scrollRef.current;
      if (!scroller) return;
      event.preventDefault();
      const { scrollTop, scrollHeight, clientHeight } = scroller;
      const room = distance > 0 ? scrollHeight - clientHeight - scrollTop : scrollTop;
      if (room > 2)
        scroller.scrollBy({ top: distance, behavior: event.repeat ? 'auto' : 'smooth' });
      else if (isPaged && !event.repeat) (distance > 0 ? goToNext : goToPrevious)();
    };

    const handleKeyPress = (event: KeyboardEvent) => {
      if (event.key === 'f' && (event.ctrlKey || event.metaKey) && onSearch) {
        event.preventDefault();
        onSearch();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;

      const target = event.target as Element | null;
      if (target?.closest?.(KEYS_TAKEN)) return;

      switch (event.key) {
        case 'ArrowLeft':
          if (isPaged) goToPrevious();
          break;
        case 'ArrowRight':
          if (isPaged) goToNext();
          break;
        case 'ArrowUp':
          move(event, -LINE_STEP);
          break;
        case 'ArrowDown':
          move(event, LINE_STEP);
          break;
        case ' ': {
          if (target?.closest?.('button, a, summary')) return;
          const step = (scrollRef.current?.clientHeight ?? 0) * PAGE_STEP;
          move(event, event.shiftKey ? -step : step);
          break;
        }
        case 'Escape':
          setIsControlsVisible(false);
          return;
        default:
          return;
      }
      handleInteraction();
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [goToNext, goToPrevious, handleInteraction, readingMode, onSearch, scrollRef]);

  useEffect(() => {
    handleInteraction();
    return () => clearTimeout(controlsTimeoutRef.current);
  }, [handleInteraction]);

  useEffect(() => {
    const handleMouseMove = ({ clientY }: MouseEvent) => {
      if (clientY <= 80 || clientY >= window.innerHeight - 80) handleInteraction();
    };
    document.addEventListener('mousemove', handleMouseMove);
    return () => document.removeEventListener('mousemove', handleMouseMove);
  }, [handleInteraction]);

  return { isControlsVisible, handleInteraction };
};
