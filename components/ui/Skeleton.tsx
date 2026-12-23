import React from 'react';

/**
 * Role 2 of the loading system (components/ui/Loading.tsx): one
 * content-shaped shimmer block in the suite's one dialect (`.skeleton` in
 * globals.css, the theme's own ink). No 'use client' and no hooks, so route
 * loaders (server components) compose it too. Compose blocks into the
 * arriving content's real shape; the container names the wait. A lone
 * skeleton that stands for a whole surface takes `label`, which makes it the
 * named wait instead of decoration.
 */
export type SkeletonRadius = 'xs' | 'sm' | 'md' | 'lg' | 'full' | number | string;

const RADIUS_TOKENS: Record<string, string> = {
  xs: 'var(--r-xs)', sm: 'var(--r-sm)', md: 'var(--r-md)', lg: 'var(--r-lg)', full: 'var(--r-full)',
};

export function skeletonRadius(radius: SkeletonRadius): string | number {
  return typeof radius === 'string' && radius in RADIUS_TOKENS ? RADIUS_TOKENS[radius] : radius;
}

export function Skeleton({ height, width, radius = 'md', label, as = 'div', className, style }: {
  height: number | string;
  width?: number | string;
  /** A radius token (xs 4 · sm 8 · md 14 · lg 20 · full) or a length. */
  radius?: SkeletonRadius;
  /** Only for a skeleton that alone stands for a surface: names the wait. */
  label?: string;
  /** `span` inside running text (a number that has not arrived). */
  as?: 'div' | 'span';
  className?: string;
  style?: React.CSSProperties;
}) {
  const Tag = as;
  // Every skeleton waits 150 ms before it shows (the anti-flash rule), not
  // only a named lone one: composed blocks flashed in and out on fast
  // answers exactly like a lone slab did (owner's phone Home, Dec 12).
  const base = 'skeleton skeleton-wait';
  const a11y = label
    ? { role: 'status', 'aria-busy': true, 'aria-label': label }
    : { 'aria-hidden': true };
  return (
    <Tag
      className={className ? `${base} ${className}` : base}
      {...a11y}
      style={{
        display: as === 'span' ? 'inline-block' : undefined,
        height,
        width: width ?? '100%',
        borderRadius: skeletonRadius(radius),
        ...style,
      }}
    />
  );
}

/**
 * A list that has not arrived: `rows` shimmer rows in the list's own rhythm,
 * under one named wait (role="status" with the surface's words). The common
 * case of a panel or page whose content is a list of rows or cards.
 */
export function SkeletonList({ label = 'Loading', rows = 3, height = 48, gap = 8, radius = 'md', style }: {
  label?: string;
  rows?: number;
  height?: number;
  gap?: number;
  radius?: SkeletonRadius;
  style?: React.CSSProperties;
}) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="skeleton-wait" style={{ display: 'flex', flexDirection: 'column', gap, ...style }}>
      {Array.from({ length: rows }, (_, i) => (
        // Last rows shorter, the same on server and browser: a list, not a wall.
        <Skeleton key={i} height={height} radius={radius} width={i === rows - 1 && rows > 1 ? '72%' : '100%'} />
      ))}
    </div>
  );
}

/** The floor: words in a dense line (a count, a small modal section) where a
 *  shimmer would be louder than the wait. Never a page's or panel's sole
 *  content — that is SkeletonList or PanelLoading. Fades in after 150 ms like
 *  every placeholder, so a fast answer never flashes it. */
export function LoadingText({ label = 'Loading', className, style }: {
  label?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span role="status" className={className ? `loading-text ${className}` : 'loading-text'} style={style}>
      {label}…
    </span>
  );
}
