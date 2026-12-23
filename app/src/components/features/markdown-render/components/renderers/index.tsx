import React, { createContext, use } from 'react';
import type { Components } from 'react-markdown';

import BlockquoteRender from './block-render';
import CodeRender from './code-render';
import HeadingRender from './heading-render';
import HorizontalRuleRender from './horizontal-rule-render';
import ImageRender from './image-render';
import InlineCodeRender from './inline-code-render';
import LinkRender from './link-render';
import ListRender from './list-render';
import ParagraphRender from './paragraph-render';
import { tableComponents } from './table-render';

/** Whether the code being rendered is a block. */
const BlockContext = createContext(false);

const CodeElement: React.FC<React.ComponentPropsWithoutRef<'code'>> = ({ className, children }) =>
  use(BlockContext) ? (
    <CodeRender className={className}>{children}</CodeRender>
  ) : (
    <InlineCodeRender>{children}</InlineCodeRender>
  );

export const markdownComponents: Components = {
  h1: (props: React.ComponentPropsWithoutRef<'h1'>) => <HeadingRender level={1} {...props} />,
  h2: (props: React.ComponentPropsWithoutRef<'h2'>) => <HeadingRender level={2} {...props} />,
  h3: (props: React.ComponentPropsWithoutRef<'h3'>) => <HeadingRender level={3} {...props} />,
  h4: (props: React.ComponentPropsWithoutRef<'h4'>) => <HeadingRender level={4} {...props} />,
  h5: (props: React.ComponentPropsWithoutRef<'h5'>) => <HeadingRender level={5} {...props} />,

  h6: (props: React.ComponentPropsWithoutRef<'h6'>) => <HeadingRender level={6} {...props} />,

  p: (props: React.ComponentPropsWithoutRef<'p'>) => <ParagraphRender {...props} />,

  blockquote: (props: React.ComponentPropsWithoutRef<'blockquote'>) => (
    <BlockquoteRender {...props} />
  ),

  // A `pre` is what makes code a block. Its own element would be in the way of
  // the editor's layout, so it only passes that on.
  pre: ({ children }: React.ComponentPropsWithoutRef<'pre'>) => (
    <BlockContext value={true}>{children}</BlockContext>
  ),
  code: CodeElement,

  ul: (props: React.ComponentPropsWithoutRef<'ul'>) => (
    <ListRender type="ul" props={{ ...props }} />
  ),
  ol: (props: React.ComponentPropsWithoutRef<'ol'>) => (
    <ListRender type="ol" props={{ ...props }} />
  ),
  li: (props: React.ComponentPropsWithoutRef<'li'>) => (
    <ListRender type="li" props={{ ...props }} />
  ),

  a: (props: React.ComponentPropsWithoutRef<'a'>) => <LinkRender {...props} />,

  hr: () => <HorizontalRuleRender />,

  ...tableComponents,

  // Only an image with a paragraph to itself is marked by `rehypeFigures`.
  img: ({
    node,
    ...props
  }: React.ComponentPropsWithoutRef<'img'> & {
    node?: { properties?: { dataFigure?: unknown } };
  }) =>
    node?.properties?.dataFigure ? (
      <ImageRender key={props.src} {...props} alt={props.alt ?? 'Image'} />
    ) : (
      <img
        src={props.src}
        alt={props.alt ?? ''}
        title={props.title}
        width={props.width}
        height={props.height}
        className="inline-block h-auto max-w-full align-middle"
      />
    ),

  details: ({ children, open }: React.ComponentPropsWithoutRef<'details'>) => (
    <details open={open} className="my-7 rounded-xl border-3 border-line px-5 py-3">
      {children}
    </details>
  ),
  summary: ({ children }: React.ComponentPropsWithoutRef<'summary'>) => (
    <summary className="cursor-pointer py-1 font-(family-name:--font-ui) text-lg font-bold">
      {children}
    </summary>
  ),
  kbd: ({ children }: React.ComponentPropsWithoutRef<'kbd'>) => (
    <kbd className="rounded-md border-2 border-line px-1.5 py-0.5 font-(family-name:--font-ui) text-[0.85em] font-bold">
      {children}
    </kbd>
  ),
};
