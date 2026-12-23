/**
 * Whether the reader has text selected that starts inside `element`.
 *
 * Drag-selecting ends with a click, so anything that opens on click checks this
 * first to avoid throwing the selection away.
 */
export function hasSelectionWithin(element: HTMLElement | null): boolean {
  const selection = window.getSelection();
  return (
    element !== null &&
    selection !== null &&
    !selection.isCollapsed &&
    element.contains(selection.anchorNode)
  );
}
