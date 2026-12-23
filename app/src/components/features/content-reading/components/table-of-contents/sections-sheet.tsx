import { BottomSheet, BottomSheetContent, BottomSheetTitle } from '@/components/ui/bottom-sheet';
import type { MarkdownSection } from '@/services/section/parsing';

import { TreeOfContents } from './tree-of-contents';

interface SectionsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sections: MarkdownSection[];
  currentIndex: number;
  readSections: Set<number>;
  onSelect: (index: number) => void;
}

/** Every section in a sheet, for when the tabs beside the page aren't showing. */
const SectionsSheet: React.FC<SectionsSheetProps> = ({
  open,
  onOpenChange,
  sections,
  currentIndex,
  readSections,
  onSelect,
}) => (
  <BottomSheet open={open} onOpenChange={onOpenChange}>
    <BottomSheetContent aria-describedby={undefined}>
      <BottomSheetTitle>Sections</BottomSheetTitle>
      <TreeOfContents
        sections={sections.map(({ title, level }, id) => ({ id, title, level }))}
        currentIndex={currentIndex}
        readSections={readSections}
        showProgress
        handleSelectCard={(index) => {
          onSelect(index);
          onOpenChange(false);
        }}
      />
    </BottomSheetContent>
  </BottomSheet>
);

export default SectionsSheet;
