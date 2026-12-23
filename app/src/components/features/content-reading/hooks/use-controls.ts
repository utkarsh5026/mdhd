import { useCallback, useEffect, useRef, useState } from 'react';

/** How long the bar stays once shown, in ms, unless the mouse is on it. */
const CONTROLS_TIMEOUT = 4000;
/** How long the bar stays after the mouse moves off it, in ms. */
const LEAVE_DELAY = 600;
/** How close to the top of the window the mouse must be to ask for the bar, in px. */
const EDGE = 12;
/** How long the mouse must stay there, in ms, so passing through does nothing. */
const EDGE_DWELL = 200;
/** Height treated as the bar once it is showing, in px. */
const BAR_HEIGHT = 60;
/** Height of the strip at the top where a touch brings the bar, in px. */
const TAP_ZONE = 80;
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
 *
 * The controls stay out of the way of reading: scrolling, turning pages and
 * moving the mouse over the text never bring them back. Resting the mouse on
 * the top edge does, as does touching the top of the page, or pressing Tab.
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
  const isMouseOnBarRef = useRef(false);

  const hideAfter = useCallback((delay: number) => {
    clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = window.setTimeout(() => setIsControlsVisible(false), delay);
  }, []);

  const handleInteraction = useCallback(() => {
    setIsControlsVisible(true);
    hideAfter(CONTROLS_TIMEOUT);
  }, [hideAfter]);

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
          break;
        case 'Tab':
          handleInteraction();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [goToNext, goToPrevious, handleInteraction, readingMode, onSearch, scrollRef]);

  useEffect(() => {
    handleInteraction();
    return () => clearTimeout(controlsTimeoutRef.current);
  }, [handleInteraction]);

  useEffect(() => {
    let dwell = 0;
    const cancelDwell = () => {
      clearTimeout(dwell);
      dwell = 0;
    };

    const leaveBar = () => {
      cancelDwell();
      if (!isMouseOnBarRef.current) return;
      isMouseOnBarRef.current = false;
      hideAfter(LEAVE_DELAY);
    };

    const handlePointerMove = ({ clientY, pointerType, buttons }: PointerEvent) => {
      if (pointerType !== 'mouse') return;

      if (isControlsVisible) {
        if (clientY > BAR_HEIGHT) {
          leaveBar();
        } else {
          isMouseOnBarRef.current = true;
          clearTimeout(controlsTimeoutRef.current);
        }
        return;
      }

      // A held button means text is being selected, not the bar being sought.
      if (clientY > EDGE || buttons !== 0) {
        cancelDwell();
      } else if (!dwell) {
        dwell = window.setTimeout(() => {
          // A resting mouse sends no more events, so count it as on the bar now.
          isMouseOnBarRef.current = true;
          clearTimeout(controlsTimeoutRef.current);
          setIsControlsVisible(true);
        }, EDGE_DWELL);
      }
    };

    const handleClick = (event: MouseEvent) => {
      const isMouse = (event as PointerEvent).pointerType === 'mouse';
      // Keyboard and scripted clicks report a detail of 0 and no real position.
      if (!isMouse && event.detail > 0 && event.clientY <= TAP_ZONE) handleInteraction();
    };

    const root = document.documentElement;
    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('click', handleClick);
    root.addEventListener('mouseleave', leaveBar);
    return () => {
      cancelDwell();
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('click', handleClick);
      root.removeEventListener('mouseleave', leaveBar);
    };
  }, [isControlsVisible, handleInteraction, hideAfter]);

  return { isControlsVisible, handleInteraction };
};
