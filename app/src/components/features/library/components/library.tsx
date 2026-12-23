import { useRef, useState } from 'react';

import {
  DeleteDialog,
  RenameDialog,
  useDeleteActions,
  useFileUpload,
  useIsFileStoreInitialized,
  useRenameActions,
} from '@/components/features/file-explorer';
import { useTabsActions } from '@/components/features/tabs';
import Mascot from '@/components/shared/mascot/mascot';
import ModeToggle from '@/components/shared/theme/components/mode-toggle';
import { Button } from '@/components/ui/button';
import type { FileTreeNode } from '@/services/indexeddb';

import { SAMPLE_DOCUMENT } from '../data/sample';
import { useBooks } from '../hooks/use-books';
import { useOpenBook } from '../hooks/use-open-book';
import { useLibraryStore } from '../store/library-store';
import BookDetails from './book-details';
import styles from './library.module.css';
import PasteDialog from './paste-dialog';
import Shelf from './shelf';

interface LibraryProps {
  /** Buttons the app shell adds to the header: tools and the account. */
  actions: React.ReactNode;
  /** Something is being dragged over the window. */
  isDropping: boolean;
}

/** The home screen: every document as a book on a shelf. */
const Library: React.FC<LibraryProps> = ({ actions, isDropping }) => {
  const books = useBooks();
  const isReady = useIsFileStoreInitialized();
  const { selectedId, newIds, welcome } = useLibraryStore();
  const { uploadFiles } = useFileUpload();
  const { openDocument } = useTabsActions();
  const openBook = useOpenBook();
  const removal = useDeleteActions();
  const renaming = useRenameActions();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isPasting, setIsPasting] = useState(false);

  const selected = books.find(({ id }) => id === selectedId) ?? books[0];
  const node: FileTreeNode | null = selected
    ? {
        id: selected.id,
        name: selected.path.split('/').pop() ?? selected.title,
        path: selected.path,
        type: 'file',
      }
    : null;

  const handleFiles = async (files: File[]) => {
    const stored = await uploadFiles(files);
    welcome(stored.map(({ id }) => id));
  };

  const addFile = () => inputRef.current?.click();

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <header className="flex items-center gap-2 px-4 py-4 sm:gap-3 sm:px-[clamp(16px,4vw,48px)]">
        <div className="mr-auto flex items-center gap-2.5 max-[389px]:gap-1.5">
          <Mascot
            className="w-9 shrink-0 max-[389px]:w-7 sm:w-10"
            surprised={isDropping}
            hopKey={Array.from(newIds).join()}
          />
          <strong className="text-[28px] leading-none font-extrabold max-[389px]:text-[22px]">
            MDHD
          </strong>
        </div>
        {actions}
        <ModeToggle />
        <Button className="max-sm:px-3" onClick={addFile}>
          Add<span className="-ml-1 max-sm:hidden"> a file</span>
        </Button>
        {/* No `accept`: any text file will do, and a list would grey some out. */}
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(event) => {
            void handleFiles(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
      </header>

      {selected && node ? (
        <>
          <Shelf books={books} selectedId={selected.id} onOpen={() => void openBook(selected)} />
          <main className="flex-1 border-t-14 border-line bg-background px-4 pt-8 pb-12 sm:px-[clamp(16px,4vw,48px)] sm:pt-10">
            <div className="mx-auto max-w-[1184px]">
              <BookDetails
                book={selected}
                onOpen={() => void openBook(selected)}
                onRename={() => renaming.handleRequestRename(node)}
                onDelete={() => removal.handleRequestDelete(node)}
              />
              <Button
                variant="outline"
                className="mt-8 sm:hidden"
                onClick={() => setIsPasting(true)}
              >
                Paste text
              </Button>
            </div>
          </main>
        </>
      ) : (
        <>
          <main className="mt-[clamp(48px,14vh,140px)] flex-1 border-t-14 border-line bg-background px-4 pt-10 pb-12">
            {isReady && (
              <div
                className={`mx-auto flex max-w-xl flex-col items-center gap-5 text-center ${styles.details}`}
              >
                <h1 className="text-[clamp(34px,5vw,52px)] leading-[1.02] font-extrabold text-balance">
                  Your shelf is empty
                </h1>
                <p className="text-[19px] leading-snug text-balance text-muted-foreground">
                  Drop in anything made of words: Markdown, Word documents, text files, spreadsheets
                  saved as CSV, or code.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Button variant="secondary" size="lg" onClick={addFile}>
                    Choose files
                  </Button>
                  <Button variant="outline" size="lg" onClick={() => setIsPasting(true)}>
                    Paste text
                  </Button>
                </div>
                <Button
                  variant="link"
                  onClick={() =>
                    void openDocument(SAMPLE_DOCUMENT, { filename: 'A short tour.md' })
                  }
                >
                  Or read a two-minute sample
                </Button>
              </div>
            )}
          </main>
        </>
      )}

      <PasteDialog open={isPasting} onOpenChange={setIsPasting} />
      <DeleteDialog
        open={removal.deleteDialogOpen}
        onOpenChange={removal.setDeleteDialogOpen}
        node={removal.nodeToDelete}
        onConfirm={() => void removal.handleConfirmDelete()}
      />
      <RenameDialog
        open={renaming.renameDialogOpen}
        onOpenChange={renaming.setRenameDialogOpen}
        node={renaming.nodeToRename}
        onConfirm={renaming.handleConfirmRename}
        isRenaming={renaming.isRenaming}
        error={renaming.renameError}
      />
    </div>
  );
};

export default Library;
