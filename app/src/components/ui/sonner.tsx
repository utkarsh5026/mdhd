import { Toaster as Sonner, type ToasterProps } from 'sonner';

import { useThemeMode } from '@/components/shared/theme/store/theme-store';

/** Toasts in the Bookshelf look: page-coloured cards with the thick outline. */
const Toaster = (props: ToasterProps) => {
  const mode = useThemeMode();

  return (
    <Sonner
      theme={mode === 'night' ? 'dark' : 'light'}
      className="toaster group"
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--line)',
          '--border-radius': '12px',
        } as React.CSSProperties
      }
      toastOptions={{
        style: { borderWidth: 3, fontFamily: 'inherit', boxShadow: 'none' },
        classNames: { description: 'text-muted-foreground!' },
      }}
      {...props}
    />
  );
};

export { Toaster };
