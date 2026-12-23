import React, { memo, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeSlug from 'rehype-slug';
import remarkGfm from 'remark-gfm';

import { ReactErrorBoundary } from '@/components/utils/react-error-boundary';
import { cn } from '@/lib/utils';

import { useRawHtml } from '../hooks/use-raw-html';
import { rehypeFigures } from '../utils/figures';
import { markdownComponents } from './renderers';

interface MarkdownRendererProps {
  markdown: string;
  className?: string;
  fontFamily?: string;
  fontSize?: number | string;
  lineHeight?: number;
  letterSpacing?: number | string;
}

/**
 * Markdown renderer with custom component styling
 */
const MarkdownRenderer: React.FC<MarkdownRendererProps> = memo(
  ({ markdown, className = '', fontFamily, fontSize, lineHeight, letterSpacing }) => {
    const containerStyle: React.CSSProperties = useMemo(
      () => ({
        fontFamily: fontFamily,
        fontSize: fontSize !== undefined ? `${fontSize}` : undefined,
        lineHeight: lineHeight !== undefined ? `${lineHeight}` : undefined,
        letterSpacing: letterSpacing !== undefined ? `${letterSpacing}px` : undefined,
      }),
      [fontFamily, fontSize, lineHeight, letterSpacing]
    );

    const rawHtml = useRawHtml(markdown);

    return (
      <div className={cn('markdown-content', className)} style={containerStyle}>
        <ReactErrorBoundary
          fallback={
            <div className="p-4 text-sm text-muted-foreground border border-destructive/20 rounded-md bg-destructive/5">
              Failed to render this section. Try refreshing the page.
            </div>
          }
        >
          <ReactMarkdown
            components={markdownComponents}
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[
              // HTML in the text becomes elements first, so that it's sanitized too.
              ...(rawHtml ? [rawHtml] : []),
              [
                rehypeSanitize,
                {
                  ...defaultSchema,
                  // Removed with their contents, which aren't meant to be read.
                  strip: [...(defaultSchema.strip ?? []), 'style', 'title'],
                  attributes: {
                    ...defaultSchema.attributes,
                    code: [
                      ...(defaultSchema.attributes?.code || []),
                      ['className', /^language-[\w+-]+$/],
                    ],
                  },
                },
              ],
              // Deliberately after sanitize. Sanitize rewrites author-supplied
              // ids to `user-content-*` to prevent DOM clobbering, but it does
              // not rewrite `#fragment` hrefs to match — running slug first
              // would produce ids that a document's own anchor links miss.
              // Running it last yields clean, github-slugger ids (the targets
              // docs are already written against) while author ids keep the
              // clobber-safe prefix.
              rehypeSlug,
              rehypeFigures,
            ]}
          >
            {markdown}
          </ReactMarkdown>
        </ReactErrorBoundary>
      </div>
    );
  }
);

MarkdownRenderer.displayName = 'MarkdownRenderer';

export default MarkdownRenderer;
