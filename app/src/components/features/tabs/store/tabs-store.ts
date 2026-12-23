import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';

import { patch, patchById, patchNested } from '@/lib/store-utils';
import { saveDocument } from '@/services/files/save-content';
import { fileStorageDB } from '@/services/indexeddb/file-db';
import { parseMarkdownIntoSections } from '@/services/section/parsing';

import { createBookmarkSlice } from './bookmark-slice';
import { createTab, extractTitleFromMarkdown, hashString } from './helpers';
import { customTabsStorage, type PersistedTabsState } from './storage';
import type { Tab, TabReadingState, TabsActions, TabsState } from './types';

const STORAGE_VERSION = 1;
const STORAGE_KEY = 'mdhd-tabs-storage';

/**
 * Tabs Store
 *
 * Manages multiple tabs with individual reading states.
 * Supports persistence to localStorage.
 */
export const useTabsStore = create<TabsState & TabsActions>()(
  devtools(
    persist(
      (set, get, api) => ({
        tabs: [],
        activeTabId: null,
        showEmptyState: true,
        version: STORAGE_VERSION,
        _hasHydrated: false,

        addTab: (newTab: Tab) => {
          set((state) => ({
            tabs: [...state.tabs, newTab],
            activeTabId: newTab.id,
            showEmptyState: false,
          }));
          return newTab.id;
        },

        updateTab: (tabId: string, updater: Partial<Tab> | ((tab: Tab) => Partial<Tab>)) => {
          set((state) => ({
            tabs: patchById(state.tabs, 'id', tabId, updater),
          }));
        },

        createTab: (
          content: string,
          title?: string,
          sourceFileId?: string,
          sourcePath?: string
        ) => {
          const resolvedTitle = title || extractTitleFromMarkdown(content);

          const newTab = createTab(content, resolvedTitle, {
            fileID: sourceFileId,
            path: sourcePath,
          });

          return get().addTab(newTab);
        },

        openDocument: async (content, options = {}) => {
          if (!content.trim()) return null;

          const { filename, title } = options;

          try {
            const file = await saveDocument(content, filename);
            const resolvedTitle = title || extractTitleFromMarkdown(content) || file.name;

            const tabId = get().createTab(content, resolvedTitle, file.id, file.path);

            // Refresh the file explorer tree so the new file appears immediately.
            // Dynamic import avoids a static cycle between tabs-store and file-store.
            import('@/components/features/file-explorer/store/file-store')
              .then(({ useFileStore }) => useFileStore.getState().refreshFileTree())
              .catch((err) =>
                console.error('[tabs-store] Failed to refresh file tree after save:', err)
              );

            return tabId;
          } catch (err) {
            console.error('[tabs-store] Failed to save document:', err);
            return null;
          }
        },

        createFromPaste: async (content: string, title?: string) => {
          return get().openDocument(content, { title });
        },

        adoptContent: (tabId, content) => {
          const { metadata, sections } = parseMarkdownIntoSections(content);

          get().updateTab(tabId, (tab) => ({
            content,
            contentHash: hashString(content),
            readingState: patch(tab.readingState, {
              sections,
              metadata,
              isInitialized: sections.length > 0,
              // The document may have been replaced by a shorter one.
              currentIndex: Math.min(
                tab.readingState.currentIndex,
                Math.max(0, sections.length - 1)
              ),
            }),
          }));
        },

        setTabsState: (tabs: Tab[], activeTabId: string | null, showEmptyState: boolean) => {
          set({ tabs, activeTabId, showEmptyState });
        },

        setActiveTab: (tabId: string) => {
          const tab = get().tabs.find((t) => t.id === tabId);
          if (!tab) return;

          get().updateTab(tabId, { lastAccessedAt: Date.now() });

          set({
            activeTabId: tabId,
            showEmptyState: false,
          });

          const isAuthenticated = !!localStorage.getItem('mdhd-auth-token');
          if (isAuthenticated && tab.sourceFileId) {
            const fileId = tab.sourceFileId;
            import('@/services/bookmarks').then(({ fetchBookmarks, toLocalBookmark }) =>
              fetchBookmarks(fileId)
                .then((bms) => get().setBookmarks(tabId, bms.map(toLocalBookmark)))
                .catch((err) => console.error('[tabs-store] Failed to load bookmarks:', err))
            );
          }
        },

        updateTabReadingState: (tabId: string, newReadingState: Partial<TabReadingState>) => {
          get().updateTab(tabId, (tab) => ({
            readingState: patch(tab.readingState, newReadingState),
          }));
        },

        getTabById: (tabId: string) => {
          return get().tabs.find((t) => t.id === tabId);
        },

        setShowEmptyState: (show: boolean) => {
          set({ showEmptyState: show });
        },

        findTabByFileId: (fileId: string) => {
          return get().tabs.find((t) => t.sourceFileId === fileId);
        },

        updateTabPath: (fileId: string, newPath: string, newTitle: string) => {
          set((state) => ({
            tabs: state.tabs.map((t) => {
              if (t.sourceFileId !== fileId) return t;
              return { ...t, sourcePath: newPath, title: newTitle };
            }),
          }));
        },

        ...createBookmarkSlice(set, get, api),

        initializeTabSections: () => {
          set((state) => ({
            tabs: state.tabs.map((t) => {
              if (t.readingState.isInitialized || !t.content) return t;
              const { metadata, sections } = parseMarkdownIntoSections(t.content);
              return patchNested(t, 'readingState', {
                sections,
                metadata,
                isInitialized: sections.length > 0,
              });
            }),
          }));
        },
      }),
      {
        name: STORAGE_KEY,
        storage: customTabsStorage,
        partialize: ({ tabs, activeTabId, showEmptyState, version }) =>
          ({
            tabs,
            activeTabId,
            showEmptyState,
            version,
          }) as unknown as PersistedTabsState,
        version: STORAGE_VERSION,
        onRehydrateStorage: () => (state, error) => {
          if (error) {
            console.error('Error rehydrating tabs session:', error);
          } else if (state) {
            state._hasHydrated = true;

            if (state.tabs.some((t) => t.content && !t.readingState.isInitialized)) {
              setTimeout(() => {
                useTabsStore.getState().initializeTabSections();
              }, 0);
            }

            const tabsNeedingContent = state.tabs.filter((t) => !t.content && t.sourceFileId);
            if (tabsNeedingContent.length > 0) {
              Promise.all(
                tabsNeedingContent.map(async (tab) => {
                  try {
                    const file = tab.sourceFileId
                      ? await fileStorageDB.getFile(tab.sourceFileId)
                      : null;
                    return { tabId: tab.id, content: file?.content ?? null };
                  } catch (err) {
                    console.error(`[tabs-store] Failed to load content for tab ${tab.id}:`, err);
                    return { tabId: tab.id, content: null };
                  }
                })
              )
                .then((results) => {
                  const { adoptContent } = useTabsStore.getState();
                  for (const { tabId, content } of results) {
                    if (content) adoptContent(tabId, content);
                  }
                })
                .catch((err) => {
                  console.error('[tabs-store] Tab rehydration failed:', err);
                });
            }
          }
        },
      }
    ),
    {
      name: 'tabs-store',
    }
  )
);
