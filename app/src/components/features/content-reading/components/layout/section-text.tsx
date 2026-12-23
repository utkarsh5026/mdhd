import CustomMarkdownRenderer from '@/components/features/markdown-render/components/markdown-render';
import {
  useReadingDisplay,
  useTypography,
} from '@/components/features/settings/store/reading-settings-store';
import { fontFamilyMap } from '@/lib/font';
import type { MarkdownSection } from '@/services/section/parsing';

import styles from './reading-desk.module.css';

/** One section, set in the reader's own type settings. */
const SectionText: React.FC<{ section: MarkdownSection }> = ({ section }) => {
  const { typography } = useTypography();
  const { settings } = useReadingDisplay();

  return (
    <div
      dir="auto"
      data-title={section.title.length > 60 ? 'long' : undefined}
      className={styles.text}
      style={
        {
          '--reading-size': `${typography.fontSize}px`,
          '--measure': `${settings.contentWidth}px`,
          fontSize: 'var(--reading-size)',
          lineHeight: typography.lineHeight,
        } as React.CSSProperties
      }
    >
      <CustomMarkdownRenderer
        markdown={section.content}
        fontFamily={fontFamilyMap[typography.fontFamily]}
      />
    </div>
  );
};

export default SectionText;
