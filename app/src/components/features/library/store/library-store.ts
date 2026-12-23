import { create } from 'zustand';

interface LibraryState {
  /** File id of the book standing out from the row, or `null` to take the first. */
  selectedId: string | null;
  /** Books put on the shelf a moment ago, which drop in rather than just appear. */
  newIds: ReadonlySet<string>;
  select: (id: string) => void;
  /** Marks books as just added and picks out the last of them. */
  welcome: (ids: string[]) => void;
  /** Marks nothing as just added, so no book drops in a second time. */
  settle: () => void;
}

/**
 * What the shelf is showing. Kept outside the component so the same book is
 * still picked out on the way back from reading; deliberately not persisted.
 */
export const useLibraryStore = create<LibraryState>((set) => ({
  selectedId: null,
  newIds: new Set(),
  select: (id) => set({ selectedId: id }),
  settle: () => set({ newIds: new Set() }),
  welcome: (ids) =>
    set((state) => ({ newIds: new Set(ids), selectedId: ids.at(-1) ?? state.selectedId })),
}));
