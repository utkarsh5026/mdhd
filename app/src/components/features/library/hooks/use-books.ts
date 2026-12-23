import { useEffect, useState } from 'react';

import { useFileTree } from '@/components/features/file-explorer';
import { type Tab, useTabs } from '@/components/features/tabs';
import { fileStorageDB, type FileTreeNode } from '@/services/indexeddb';
import { parseMarkdownIntoSections, readingMinutes } from '@/services/section';

import type { Book } from './book';

/** What can only be known by looking inside a document. */
interface Contents {
  title: string | null;
  sectionCount: number;
  minutes: number;
}

/** Contents by {@link cacheKey}. */
type ContentsMap = ReadonlyMap<string, Contents>;

/** What was found on earlier visits to the shelf. Replaced, never changed. */
let knownContents: ContentsMap = new Map();

/** By content hash, so an edited file is looked into again. */
const cacheKey = (file: FileTreeNode): string => file.contentHash ?? file.id;

/** Rough bytes per minute of reading, for books not looked into yet. */
const BYTES_PER_MINUTE = 1500;

function flattenFiles(nodes: FileTreeNode[]): FileTreeNode[] {
  return nodes.flatMap((node) =>
    node.type === 'file' ? [node] : flattenFiles(node.children ?? [])
  );
}

/** `docs_setup-guide.md` → `docs setup guide`; source files keep their name. */
function titleFromName(name: string): string {
  const base = name.replace(/\.(md|markdown|mdx)$/i, '');
  return (/\.\w+$/.test(base) ? base : base.replace(/[_-]+/g, ' ')).trim() || name;
}

async function lookInside(file: FileTreeNode): Promise<Contents | null> {
  const stored = await fileStorageDB.getFile(file.id);
  if (!stored) return null;

  const { sections, metadata } = parseMarkdownIntoSections(stored.content);
  const first = sections[0];
  const named = typeof metadata?.title === 'string' ? metadata.title.trim() : '';
  return {
    title: named || (first && first.level > 0 ? first.title : null),
    sectionCount: sections.length,
    minutes: readingMinutes(sections),
  };
}

/**
 * Looks into every file, a few at a time so a big library doesn't hold up the
 * shelf. Files not reached yet are missing from the result.
 */
function useContents(files: FileTreeNode[]): ContentsMap {
  const [contents, setContents] = useState(knownContents);
  const missing = files.filter((file) => !contents.has(cacheKey(file)));
  const missingKey = missing.map(cacheKey).join();

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      for (let i = 0; i < missing.length && !cancelled; i += 12) {
        const found = new Map(knownContents);
        await Promise.all(
          missing.slice(i, i + 12).map(async (file) => {
            const inside = await lookInside(file).catch(() => null);
            if (inside) found.set(cacheKey(file), inside);
          })
        );
        knownContents = found;
        // Shown together, so books are resorted and resized once.
        if (!cancelled && i + 12 >= missing.length) setContents(found);
      }
    };
    void run();

    return () => {
      cancelled = true;
    };
    // The key stands for the list, which is a new array on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missingKey]);

  return contents;
}

function toBook(file: FileTreeNode, tab: Tab | undefined, contents: Contents | undefined): Book {
  const minutes = contents?.minutes ?? Math.max(1, Math.round((file.size ?? 0) / BYTES_PER_MINUTE));
  const reading = tab?.readingState;
  const currentIndex = reading?.currentIndex ?? 0;

  return {
    id: file.id,
    title: contents?.title || titleFromName(file.name),
    path: file.path,
    minutes,
    minutesLeft: reading?.sections.length
      ? readingMinutes(reading.sections.slice(currentIndex))
      : contents
        ? Math.max(1, Math.round(minutes * (1 - currentIndex / contents.sectionCount)))
        : minutes,
    sectionCount: contents?.sectionCount ?? null,
    currentIndex,
    readSections: reading?.readSections ?? new Set(),
    status: reading?.isFinished ? 'finished' : reading ? 'reading' : 'new',
  };
}

/**
 * Every stored document as a book, the most recently opened or added first.
 *
 * Reading progress comes from the document's tab, which is what remembers a
 * place in it. A file without one hasn't been opened.
 */
export function useBooks(): Book[] {
  const files = flattenFiles(useFileTree());
  const tabs = useTabs();
  const contents = useContents(files);

  const tabByFile = new Map(tabs.map((tab) => [tab.sourceFileId, tab]));
  const lastTouched = (file: FileTreeNode) =>
    Math.max(tabByFile.get(file.id)?.lastAccessedAt ?? 0, file.createdAt ?? 0);

  return files
    .sort((a, b) => lastTouched(b) - lastTouched(a))
    .map((file) => toBook(file, tabByFile.get(file.id), contents.get(cacheKey(file))));
}
