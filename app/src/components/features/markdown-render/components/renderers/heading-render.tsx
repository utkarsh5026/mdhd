import { Link2 } from 'lucide-react';
import React from 'react';
import { toast } from 'sonner';

import { useMarkdownStyleStore } from '@/components/features/markdown-style/store/markdown-style-store';
import { useReadingSettingsStore } from '@/components/features/settings/store/reading-settings-store';
import { useCopyToClipboard } from '@/hooks';
import { cn } from '@/lib/utils';

import { TEXT_SIZE_CLASS, textSize } from '../../utils/text-size-classes';

type HeadingProps = React.ComponentPropsWithoutRef<'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'>;

interface HeadingRenderProps extends HeadingProps {
  level: 1 | 2 | 3 | 4 | 5 | 6;
}

const HEADING_COLOR_CLASSES: Record<string, string> = {
  none: 'text-foreground',
  solid: 'text-primary',
  gradient: 'box-decoration-clone bg-[linear-gradient(transparent_62%,var(--cyan)_62%)] w-fit',
};

const HeadingRender: React.FC<HeadingRenderProps> = ({
  level,
  children,
  className: externalClassName,
  ...props
}) => {
  const textSizeScale = useReadingSettingsStore((s) => s.typography.textSizeScale);
  const headingColorStyle = useMarkdownStyleStore((s) => s.settings.headingColorStyle);
  const { copy } = useCopyToClipboard();

  // `id` is injected by rehype-slug during rendering; without it there is
  // nothing stable to link to, so the anchor affordance is omitted.
  const headingId = props.id;

  const handleAnchorClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (!headingId) return;

    document.getElementById(headingId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    const url = `${window.location.origin}${window.location.pathname}${window.location.search}#${headingId}`;
    window.history.replaceState(null, '', `#${headingId}`);

    const copied = await copy(url);
    toast[copied ? 'success' : 'error'](copied ? 'Link copied' : 'Could not copy link');
  };

  const colorClass = HEADING_COLOR_CLASSES[headingColorStyle ?? 'none'];

  const className = cn(
    TEXT_SIZE_CLASS,
    'group scroll-mt-6 font-(family-name:--font-ui) text-balance [overflow-wrap:anywhere]',
    level <= 2 ? 'mt-12 mb-5 leading-[1.12] font-extrabold' : 'mt-9 mb-3 leading-tight font-bold',
    colorClass,
    externalClassName
  );
  const HeadingTag = `h${level}` as React.ElementType;

  return (
    <HeadingTag {...props} className={className} style={textSize(`h${level}`, textSizeScale)}>
      {children}
      {headingId && (
        <a
          href={`#${headingId}`}
          onClick={handleAnchorClick}
          aria-label="Copy link to this heading"
          title="Copy link to this heading"
          className={[
            'ml-2 inline-flex align-middle no-underline',
            'text-muted-foreground hover:text-primary',
            // Revealed on heading hover; always reachable by keyboard.
            'opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
            'transition-opacity duration-150',
            'motion-reduce:transition-none',
          ].join(' ')}
        >
          <Link2 className="w-[0.6em] h-[0.6em]" aria-hidden="true" />
        </a>
      )}
    </HeadingTag>
  );
};

export default HeadingRender;
