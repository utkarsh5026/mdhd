import { prefersReducedMotion } from './transition';

const PIECES = 56;
const COLORS = ['#25c5f3', '#ff8a7a', '#ffffff', '#ff9f45', '#8fd6a4', '#ffe48a', '#c9b6ff'];

const between = (min: number, max: number): number => min + Math.random() * (max - min);

/**
 * Throws a handful of paper scraps, in the shelf's spine colours, up from a point.
 *
 * The pieces live outside React and remove themselves, so the celebration
 * carries on while the screen underneath it changes.
 *
 * @param x - Viewport x to throw from, in px.
 * @param y - Viewport y to throw from, in px.
 */
export function throwConfetti(x: number, y: number): void {
  if (prefersReducedMotion()) return;

  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:400';
  document.body.append(layer);

  const falls = Array.from({ length: PIECES }, (_, index) => {
    const piece = document.createElement('i');
    const width = between(9, 18);
    piece.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${width}px;height:${width * between(0.9, 1.7)}px;background:${COLORS[index % COLORS.length]};border:2px solid #16130f;border-radius:2px`;
    layer.append(piece);

    const drift = between(-0.42, 0.42) * innerWidth;
    const rise = between(0.35, 0.8) * innerHeight;
    const spin = between(-900, 900);
    return piece.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.4)', easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' },
        {
          transform: `translate(${drift * 0.75}px, ${-rise}px) rotate(${spin * 0.5}deg)`,
          offset: 0.35,
          easing: 'cubic-bezier(0.5, 0, 0.8, 0.5)',
        },
        { transform: `translate(${drift}px, ${innerHeight}px) rotate(${spin}deg)` },
      ],
      { duration: between(1700, 2600), fill: 'forwards' }
    ).finished;
  });

  void Promise.allSettled(falls).then(() => layer.remove());
}
