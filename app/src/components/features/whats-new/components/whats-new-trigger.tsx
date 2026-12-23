import React from 'react';

import { Button } from '@/components/ui/button';

import { useHasUnseenRelease, useWhatsNewActions } from '../store/whats-new-store';

/**
 * Button in the tools drawer that reopens the latest release notes.
 *
 * Carries a small dot while the newest release is still unread, so a dismissed
 * announcement is never lost.
 */
const WhatsNewTrigger: React.FC = () => {
  const hasUnseen = useHasUnseenRelease();
  const { open } = useWhatsNewActions();

  return (
    <Button variant="ghost" className="relative px-3 text-base" onClick={open}>
      What&rsquo;s new
      {hasUnseen && (
        <span className="size-2 rounded-full bg-primary">
          <span className="sr-only">Unread</span>
        </span>
      )}
    </Button>
  );
};

WhatsNewTrigger.displayName = 'WhatsNewTrigger';
export default WhatsNewTrigger;
