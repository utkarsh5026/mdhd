import React from 'react';

import { useMarkdownStyleStore } from '@/components/features/markdown-style/store/markdown-style-store';
import { cn } from '@/lib/utils';

const BLOCKQUOTE_CLASSES = {
  border: 'border-s-8 border-line bg-code px-6 py-4 rounded-e-xl',
  card: 'border-3 border-line bg-tab px-6 py-4 rounded-xl',
  minimal: 'ps-7 italic text-muted-foreground',
};

/** A quotation. Quotes inside it are indented by the same style again. */
const BlockquoteRender: React.FC<React.ComponentPropsWithoutRef<'blockquote'>> = (props) => {
  const blockquoteStyle = useMarkdownStyleStore((s) => s.settings.blockquoteStyle);

  return (
    <blockquote
      {...props}
      dir="auto"
      className={cn(
        'my-7 [overflow-wrap:anywhere] [&>:first-child]:mt-0 [&>:last-child]:mb-0',
        BLOCKQUOTE_CLASSES[blockquoteStyle]
      )}
    />
  );
};

export default BlockquoteRender;
