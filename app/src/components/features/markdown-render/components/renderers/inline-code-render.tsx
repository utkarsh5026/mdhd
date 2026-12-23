import React from 'react';

import { useMarkdownStyleStore } from '@/components/features/markdown-style/store/markdown-style-store';
import { cn } from '@/lib/utils';

const STYLE_CLASSES = {
  primary: 'bg-code',
  muted: 'bg-muted',
  bordered: 'border-2 border-line',
  ghost: 'text-primary font-semibold',
} as const;

const SHAPE_CLASSES = {
  rounded: 'rounded-md',
  pill: 'rounded-full',
  sharp: 'rounded-none',
} as const;

const InlineCodeRender: React.FC<React.ComponentPropsWithoutRef<'code'>> = ({ children }) => {
  const inlineCodeStyle = useMarkdownStyleStore((s) => s.settings.inlineCodeStyle);
  const inlineCodeShape = useMarkdownStyleStore((s) => s.settings.inlineCodeShape);

  return (
    <code
      className={cn(
        'box-decoration-clone px-1.5 py-0.5 font-mono text-[0.86em] whitespace-pre-wrap [overflow-wrap:anywhere]',
        STYLE_CLASSES[inlineCodeStyle],
        SHAPE_CLASSES[inlineCodeShape]
      )}
    >
      {children}
    </code>
  );
};

export default InlineCodeRender;
