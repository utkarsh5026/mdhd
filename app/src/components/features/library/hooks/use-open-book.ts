import { toast } from 'sonner';

import { useTabsActions, useTabsStore } from '@/components/features/tabs';
import { withTransition } from '@/lib/transition';
import { fileStorageDB } from '@/services/indexeddb';

import { useLibraryStore } from '../store/library-store';
import type { Book } from './book';

/**
 * Takes a book off the shelf and opens it where it was left. A finished one
 * starts again from the beginning.
 */
export function useOpenBook(): (book: Pick<Book, 'id' | 'title' | 'status'>) => Promise<void> {
  const { createTab, setActiveTab, findTabByFileId, updateTabReadingState } = useTabsActions();

  return async ({ id, title, status }) => {
    // Fetched before the transition starts, which has to be synchronous.
    const existing = findTabByFileId(id);
    const file = existing?.content ? null : await fileStorageDB.getFile(id);
    if (!existing?.content && !file) {
      toast.error(`"${title}" isn't on this device any more`);
      return;
    }

    useLibraryStore.getState().settle();
    withTransition('book', () => {
      if (!existing) {
        createTab(file!.content, file!.name, file!.id, file!.path);
        return;
      }
      if (file) useTabsStore.getState().adoptContent(existing.id, file.content);
      if (status === 'finished') {
        updateTabReadingState(existing.id, {
          currentIndex: 0,
          readSections: new Set([0]),
          scrollProgress: 0,
          isFinished: false,
        });
      }
      setActiveTab(existing.id);
    });
  };
}
