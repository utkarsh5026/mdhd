import { Component, type RefObject } from 'react';

import { prefersReducedMotion } from '@/lib/transition';

const DURATION = 520;
const EASING = 'cubic-bezier(0.45, 0.05, 0.4, 1)';
const FLAT = 'perspective(2600px) rotateY(0deg)';
const EDGE_ON = 'perspective(2600px) rotateY(-90deg)';
/** Pages with more elements than this are swapped, not turned: copying one would stutter. */
const MAX_ELEMENTS = 6000;

interface PageTurnerProps {
  /** Position of the page showing. A change turns the page. */
  index: number;
  /** Off while everything is one long page. */
  isEnabled: boolean;
  scrollRef: RefObject<HTMLElement | null>;
  pageRef: RefObject<HTMLElement | null>;
  children: React.ReactNode;
}

/**
 * Copies the part of the page that is on screen, in the exact place it is in.
 */
function copyVisiblePage(page: HTMLElement, scroller: HTMLElement): HTMLElement | null {
  const stage = scroller.parentElement;
  if (!stage || page.getElementsByTagName('*').length > MAX_ELEMENTS) return null;

  const view = scroller.getBoundingClientRect();
  const box = page.getBoundingClientRect();
  const top = Math.max(box.top, view.top);
  const height = Math.min(box.bottom, view.bottom) - top;
  if (height <= 0) return null;

  const origin = stage.getBoundingClientRect();
  const sheet = page.cloneNode(true) as HTMLElement;
  Object.assign(sheet.style, {
    position: 'absolute',
    inset: `${box.top - top}px auto auto 0`,
    width: `${box.width}px`,
    margin: '0',
    boxShadow: 'none',
    viewTransitionName: 'none',
  });

  const frame = document.createElement('div');
  frame.inert = true;
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, {
    position: 'absolute',
    left: `${box.left - origin.left}px`,
    top: `${top - origin.top}px`,
    width: `${box.width}px`,
    height: `${height}px`,
    overflow: 'hidden',
    isolation: 'isolate',
    pointerEvents: 'none',
    transformOrigin: '0 50%',
  });
  frame.append(sheet);
  return frame;
}

/**
 * Turns the page over its left edge whenever the section changes.
 *
 * Going on, a copy of the old page lifts off the new one. Going back, a
 * copy of the new page comes down on the old one. A class because `getSnapshotBeforeUpdate` is
 * the only place React lets anyone see the old page once the change is certain.
 */
class PageTurner extends Component<PageTurnerProps> {
  private stop: () => void = () => {};

  getSnapshotBeforeUpdate(previous: PageTurnerProps): HTMLElement | null {
    const { index, isEnabled, scrollRef, pageRef } = this.props;
    if (previous.index === index || !isEnabled || !previous.isEnabled) return null;
    // A turn still under way gives up its place to the next one.
    this.stop();
    if (prefersReducedMotion() || !pageRef.current || !scrollRef.current) return null;
    return copyVisiblePage(pageRef.current, scrollRef.current);
  }

  componentDidUpdate(previous: PageTurnerProps, _: unknown, copy: HTMLElement | null): void {
    const { index, isEnabled, scrollRef, pageRef } = this.props;
    if (previous.index === index || !isEnabled) return;

    const scroller = scrollRef.current;
    const page = pageRef.current;
    if (!scroller || !page) return;
    scroller.scrollTop = 0;
    // The button just pressed is on the page that went. Reading resumes at the top.
    if (page.contains(document.activeElement)) page.focus({ preventScroll: true });
    if (copy) this.turn(copy, page, scroller, index > previous.index);
  }

  componentWillUnmount(): void {
    this.stop();
  }

  private turn(old: HTMLElement, page: HTMLElement, scroller: HTMLElement, isForward: boolean) {
    const timing = { duration: DURATION, easing: EASING };
    const animations: Animation[] = [];
    const sheets = [old];
    let frame = 0;

    const stop = () => {
      cancelAnimationFrame(frame);
      animations.forEach((animation) => animation.cancel());
      sheets.forEach((sheet) => sheet.remove());
      if (this.stop === stop) this.stop = () => {};
    };
    this.stop = stop;
    scroller.after(old);

    if (isForward) {
      const turning = old.animate({ transform: [FLAT, EDGE_ON] }, { ...timing, fill: 'forwards' });
      turning.onfinish = stop;
      // The next page is the top of the stack, one step lower down.
      animations.push(turning, page.animate({ transform: ['translateY(6px)', 'none'] }, timing));
      return;
    }

    // Code blocks fill themselves in just after the page is there, so it is
    // copied a frame later. The old page covers it until then.
    frame = requestAnimationFrame(() => {
      const incoming = copyVisiblePage(page, scroller);
      if (!incoming) return stop();
      sheets.push(incoming);
      old.after(incoming);
      const turning = incoming.animate({ transform: [EDGE_ON, FLAT] }, timing);
      turning.onfinish = stop;
      animations.push(turning);
    });
  }

  render(): React.ReactNode {
    return this.props.children;
  }
}

export default PageTurner;
