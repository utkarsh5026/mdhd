import { flushSync } from 'react-dom';

/** Whether the reader has asked their device for less movement. */
export const prefersReducedMotion = (): boolean =>
  globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** What is changing, which decides how `index.css` animates it. */
type TransitionKind = 'book' | 'mode';

/** Where a mode change spreads from, in viewport pixels. */
interface Origin {
  x: number;
  y: number;
}

/**
 * Applies a state change as one continuous movement.
 *
 * - `book` carries the element with the `book` transition name from its place
 *   on the shelf to the open page, or back.
 * - `mode` spreads Day over Night, or the reverse, from the button pressed.
 *
 * Browsers without view transitions, and readers who prefer reduced motion, get
 * the change at once.
 *
 * @param kind - What is changing.
 * @param update - Makes the change. Must do so synchronously.
 * @param origin - Centre of the spread, for `mode`.
 */
export function withTransition(kind: TransitionKind, update: () => void, origin?: Origin): void {
  if (!document.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }

  const root = document.documentElement;
  root.dataset.transition = kind;
  const transition = document.startViewTransition(() => flushSync(update));

  if (kind === 'mode') {
    const { x, y } = origin ?? { x: innerWidth, y: 0 };
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    transition.ready
      .then(() =>
        root.animate(
          { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 520, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' }
        )
      )
      // Rejects when another transition starts first. That one wins; the
      // change itself has been made either way.
      .catch(() => {});
  }

  transition.finished
    .catch(() => {})
    .finally(() => {
      if (root.dataset.transition === kind) delete root.dataset.transition;
    });
}
