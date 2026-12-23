import { AlignLeft, List } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';

import { transformBionicChildren } from '../../hooks/use-bionic-transform';
import { splitChildrenIntoSentences, useParagraphToList } from '../../hooks/use-paragraph-to-list';
import {
  useBionicReading,
  useBodyFontWeight,
  useSentenceFocusOnHover,
  useSpacing,
  useTextLayout,
} from '../../hooks/use-typography-settings';
import { TEXT_SIZE_CLASS, textSize } from '../../utils/text-size-classes';
import {
  BODY_FONT_WEIGHT_CLASSES,
  LETTER_SPACING_CLASSES,
  PARAGRAPH_SPACING_CLASSES,
  TEXT_ALIGNMENT_CLASSES,
  TEXT_INDENT_CLASSES,
  WORD_SPACING_CLASSES,
} from '../../utils/typography-classes';

/**
 * ParagraphRender Component
 *
 * Renders paragraph elements with enhanced typography and spacing for optimal readability.
 * Includes a toggle button (visible on hover) to switch between paragraph and list view,
 * which splits the text into individual sentences for enhanced scannability.
 */
const ParagraphRender: React.FC<React.ComponentPropsWithoutRef<'p'>> = ({ children, ...rest }) => {
  const bionicReading = useBionicReading();
  const sentenceFocusOnHover = useSentenceFocusOnHover();
  const { textSizeScale, textAlignment, textIndent } = useTextLayout();
  const { letterSpacing, wordSpacing, paragraphSpacing } = useSpacing();
  const bodyFontWeight = useBodyFontWeight();
  const { isListView, sentences, toggleListView } = useParagraphToList(children);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  const focusSentences = useMemo(
    () => (sentenceFocusOnHover && !isListView ? splitChildrenIntoSentences(children) : []),
    [sentenceFocusOnHover, isListView, children]
  );

  const bionicChildren = useMemo(
    () => (bionicReading ? transformBionicChildren(children) : children),
    [bionicReading, children]
  );

  const paragraphClasses = [
    'text-pretty [overflow-wrap:anywhere]',
    TEXT_SIZE_CLASS,
    LETTER_SPACING_CLASSES[letterSpacing],
    BODY_FONT_WEIGHT_CLASSES[bodyFontWeight],
    WORD_SPACING_CLASSES[wordSpacing],
    TEXT_ALIGNMENT_CLASSES[textAlignment],
    TEXT_INDENT_CLASSES[textIndent],
  ].join(' ');

  const wrapperClasses = `relative group/para first:mt-0 last:mb-0 ${PARAGRAPH_SPACING_CLASSES[paragraphSpacing]}`;

  // Hidden without a mouse: it only shows on hover, and would be tapped unseen.
  const toggleButton = sentences.length > 1 && (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggleListView}
      title={isListView ? 'Show as paragraph' : 'Show as list'}
      className="
        opacity-0 group-hover/para:opacity-100 focus-visible:opacity-100
        [@media(hover:none)]:hidden
        transition-opacity duration-200
        absolute -right-1 top-0
        h-6 w-6 p-0 rounded-lg
        hover:bg-primary/10 hover:text-primary
        text-muted-foreground
        cursor-pointer
      "
    >
      {isListView ? <AlignLeft className="w-3.5 h-3.5" /> : <List className="w-3.5 h-3.5" />}
    </Button>
  );

  if (isListView) {
    const listBaseClasses = [
      'ps-6 sm:ps-7',
      'space-y-1.5 sm:space-y-2.5',
      TEXT_SIZE_CLASS,
      'text-pretty [overflow-wrap:anywhere]',
      'list-disc marker:text-primary',
      LETTER_SPACING_CLASSES[letterSpacing],
      BODY_FONT_WEIGHT_CLASSES[bodyFontWeight],
      WORD_SPACING_CLASSES[wordSpacing],
    ].join(' ');

    const listItemClasses = ['pl-1 sm:pl-2', '[overflow-wrap:anywhere] text-pretty'].join(' ');

    return (
      <div className={wrapperClasses}>
        {toggleButton}
        <ul className={listBaseClasses} style={textSize('body', textSizeScale)}>
          {sentences.map((sentence, i) => (
            <li key={i} className={listItemClasses}>
              {bionicReading ? transformBionicChildren(sentence) : sentence}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const showSentenceFocus = focusSentences.length > 1;

  return (
    <div className={wrapperClasses}>
      {toggleButton}
      <p
        {...rest}
        dir="auto"
        className={paragraphClasses}
        style={textSize('body', textSizeScale)}
        onMouseLeave={showSentenceFocus ? () => setFocusedIndex(null) : undefined}
      >
        {showSentenceFocus
          ? focusSentences.map((sentence, i) => (
              <span
                key={i}
                onMouseEnter={() => setFocusedIndex(i)}
                className={`transition-opacity duration-150 ${
                  focusedIndex !== null && focusedIndex !== i ? 'opacity-30' : 'opacity-100'
                }`}
              >
                {bionicReading ? transformBionicChildren(sentence) : sentence}
                {i < focusSentences.length - 1 ? ' ' : ''}
              </span>
            ))
          : bionicChildren}
      </p>
    </div>
  );
};

export default ParagraphRender;
