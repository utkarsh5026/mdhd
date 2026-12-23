import { useEffect, useState } from 'react';

type RawHtmlPlugin = typeof import('rehype-raw').default;

/** Kept once loaded, so later sections don't draw without their HTML first. */
let loaded: RawHtmlPlugin | null = null;

/**
 * The plugin that reads HTML written inside markdown, or null while it loads
 * or when there's no HTML in the text.
 *
 * It brings a whole HTML parser along, and most documents never need it.
 */
export function useRawHtml(markdown: string): RawHtmlPlugin | null {
  const isNeeded = /<[a-z!/]/i.test(markdown);
  const [plugin, setPlugin] = useState<{ current: RawHtmlPlugin | null }>({ current: loaded });

  useEffect(() => {
    if (!isNeeded || plugin.current) return;
    let cancelled = false;
    import('rehype-raw').then(
      (module) => {
        loaded = module.default;
        if (!cancelled) setPlugin({ current: loaded });
      },
      (error: unknown) => console.error('Could not load the HTML reader:', error)
    );
    return () => {
      cancelled = true;
    };
  }, [isNeeded, plugin]);

  return isNeeded ? plugin.current : null;
}
