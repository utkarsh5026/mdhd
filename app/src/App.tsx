import { CommandPalette } from '@/components/features/command-palette';
import { useInitialFontSetup } from '@/components/features/settings';
import { WhatsNewModal } from '@/components/features/whats-new';
import Homepage from '@/components/layout/home';
import { Toaster } from '@/components/ui/sonner';

import { useAuthRedirect } from './hooks/use-auth-redirect';
import { useSync } from './hooks/use-sync';

const App = () => {
  useInitialFontSetup();
  useAuthRedirect();
  useSync();

  return (
    <>
      <Homepage />
      <CommandPalette />
      <WhatsNewModal />
      <Toaster />
    </>
  );
};

export default App;
