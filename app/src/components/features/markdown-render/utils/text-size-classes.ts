export type TextSizeScale = 'xs' | 'sm' | 'base' | 'lg' | 'xl';

const SCALE: Record<TextSizeScale, number> = { xs: 0.78, sm: 0.9, base: 1, lg: 1.12, xl: 1.26 };

/** Size of each element relative to body text. */
const RATIO = { body: 1, h1: 2, h2: 1.55, h3: 1.28, h4: 1.12, h5: 1, h6: 0.92 } as const;

/** Applies the size {@link textSize} works out. */
export const TEXT_SIZE_CLASS = 'text-(length:--size)';

/**
 * Sets `--size` for an element, from the reader's font size and size scale.
 *
 * Works from `--reading-size`, not the parent's size, so text inside a list
 * inside a quote comes out the same as text outside them. A variable, not a
 * plain `font-size`, so a stylesheet can still override it.
 */
export const textSize = (element: keyof typeof RATIO, scale: TextSizeScale): React.CSSProperties =>
  ({
    '--size': `calc(var(--reading-size, 1.125rem) * ${RATIO[element] * SCALE[scale]})`,
  }) as React.CSSProperties;
