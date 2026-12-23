import React from 'react';

import { useMarkdownStyleStore } from '@/components/features/markdown-style/store/markdown-style-store';
import { cn } from '@/lib/utils';

import { useBionicTransform } from '../../hooks/use-bionic-transform';
import {
  useBodyFontWeight,
  useSpacing,
  useTextSizeScale,
} from '../../hooks/use-typography-settings';
import { TEXT_SIZE_CLASS, textSize } from '../../utils/text-size-classes';
import {
  BODY_FONT_WEIGHT_CLASSES,
  LETTER_SPACING_CLASSES,
  PARAGRAPH_SPACING_CLASSES,
  WORD_SPACING_CLASSES,
} from '../../utils/typography-classes';

type ListProps =
  | { type: 'ul'; props: React.ComponentPropsWithoutRef<'ul'> }
  | { type: 'ol'; props: React.ComponentPropsWithoutRef<'ol'> }
  | { type: 'li'; props: React.ComponentPropsWithoutRef<'li'> };

/**
 * ListRender Component
 *
 * Renders lists with enhanced typography and spacing for optimal readability.
 * Features responsive design, improved visual hierarchy, and better contrast.
 * Optimized for both mobile and desktop viewing experiences.
 */
const UL_LIST_STYLE_TYPE: Record<string, string> = {
  disc: 'disc',
  dash: '"– "',
  arrow: '"→ "',
  none: 'none',
};

const OL_LIST_STYLE_TYPE: Record<string, string> = {
  decimal: 'decimal',
  roman: 'lower-roman',
  alpha: 'lower-alpha',
};

const ListRender: React.FC<ListProps> = ({ type, props }) => {
  const bionicChildren = useBionicTransform(type === 'li' ? props.children : undefined);
  const textSizeScale = useTextSizeScale();
  const { letterSpacing, wordSpacing, paragraphSpacing } = useSpacing();
  const bodyFontWeight = useBodyFontWeight();
  const unorderedListMarker = useMarkdownStyleStore((s) => s.settings.unorderedListMarker);
  const orderedListMarker = useMarkdownStyleStore((s) => s.settings.orderedListMarker);

  const baseListClasses = [
    PARAGRAPH_SPACING_CLASSES[paragraphSpacing],
    'ps-6 sm:ps-7',
    'space-y-2 [&_&]:my-2',
    TEXT_SIZE_CLASS,
    'text-pretty [overflow-wrap:anywhere]',
  ].join(' ');

  const listItemClasses = [
    'pl-1 sm:pl-2',
    '[overflow-wrap:anywhere] text-pretty',
    LETTER_SPACING_CLASSES[letterSpacing],
    WORD_SPACING_CLASSES[wordSpacing],
    BODY_FONT_WEIGHT_CLASSES[bodyFontWeight],
  ].join(' ');

  if (type === 'ul') {
    return (
      <ul
        {...props}
        className={`${baseListClasses} marker:text-primary marker:font-bold`}
        style={{
          ...textSize('body', textSizeScale),
          listStyleType: UL_LIST_STYLE_TYPE[unorderedListMarker],
        }}
      />
    );
  }

  if (type === 'ol') {
    return (
      <ol
        {...props}
        className={`${baseListClasses} marker:text-primary marker:font-bold`}
        style={{
          ...textSize('body', textSizeScale),
          listStyleType: OL_LIST_STYLE_TYPE[orderedListMarker],
        }}
      />
    );
  }

  return (
    <li
      {...props}
      dir="auto"
      className={cn(
        listItemClasses,
        // The checkbox stands where the bullet would.
        props.className?.includes('task-list-item') &&
          '-ms-6 list-none ps-0 [&_input]:me-2.5 [&_input]:size-4.5 [&_input]:accent-link [&_input]:align-[-0.15em]'
      )}
    >
      {bionicChildren}
    </li>
  );
};

export default ListRender;
