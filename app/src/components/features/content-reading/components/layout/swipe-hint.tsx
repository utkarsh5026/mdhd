import { useEffect, useState } from 'react';

import { useIsTouch, useLocalStorage } from '@/hooks';
import { cn } from '@/lib/utils';

const SWIPE_HINT_KEY = 'mdhd-swipe-hint-shown';

/** Tells touch readers, once, that pages turn with a swipe. */
const SwipeHint: React.FC = () => {
  const isTouch = useIsTouch();
  const { storedValue: hintShown, setValue: setHintShown } = useLocalStorage(SWIPE_HINT_KEY, false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isTouch || hintShown) return;

    const showTimer = setTimeout(() => setVisible(true), 500);
    const hideTimer = setTimeout(() => {
      setVisible(false);
      setHintShown(true);
    }, 4000);

    return () => {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, [isTouch, hintShown, setHintShown]);

  if (!isTouch || hintShown) return null;

  return (
    <p
      className={cn(
        'pointer-events-none absolute bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-xl border-3 border-line bg-tab px-5 py-2.5 text-base font-bold whitespace-nowrap transition duration-300',
        visible ? 'opacity-100' : 'translate-y-6 opacity-0'
      )}
    >
      Swipe to turn the page
    </p>
  );
};

export default SwipeHint;
