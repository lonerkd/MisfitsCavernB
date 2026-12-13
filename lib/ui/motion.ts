// The motion vocabulary, in TypeScript: the framer-motion dialect of the
// CSS tokens in globals.css (--dur-*, --ease-*). One feel, two dialects —
// a surface names a preset here or a token there, never a bare number.
// House feels: press 120ms, hover/state 160–200ms, enter 300ms expo,
// exit 200ms expo (exits faster than enters), morphs on the spring.
// Brand stepped motion (loaders, grain) is its own doctrine, untouched.

/** Durations in seconds, mirroring --dur-fast/-med//-slow/-slower. */
export const DUR = { fast: 0.12, med: 0.16, base: 0.2, slow: 0.3, slower: 0.5 } as const;

/** Easings as framer cubic-bezier arrays, mirroring --ease-expo/-spring. */
export const EASE_EXPO = [0.16, 1, 0.3, 1] as const;
export const EASE_SPRING = [0.34, 1.56, 0.64, 1] as const;
/** The disc dial's detent ease, mirroring --ease-disc. */
export const EASE_DISC = [0.3, 0.9, 0.3, 1] as const;

/** Springs: morph is the island/layout voice, pop the small-arrival one,
 * gentle the slow settle. Stiffness/damping pairs, never re-typed. */
export const SPRING = {
  morph: { type: 'spring', stiffness: 420, damping: 34, mass: 0.9 },
  pop: { type: 'spring', stiffness: 500, damping: 36 },
  gentle: { type: 'spring', stiffness: 260, damping: 30 },
} as const;

/** A capped stagger delay: the 184th scene waits no longer than the 9th.
 * (Uncapped index delays made the last board card land 7.4s in; the cap
 * matches the editor board's Dec 12 fix, now re-exported from here.) */
export function staggerDelay(index: number, step = 0.04, cap = 12): number {
  return Math.min(Math.max(index, 0), cap) * step;
}

/** The two stock entrances. Distance shrinks on compact surfaces. */
export const fadeUp = (compact = false) => ({
  initial: { opacity: 0, y: compact ? 8 : 16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: compact ? 4 : 8 },
  transition: { duration: DUR.slow, ease: EASE_EXPO },
});
export const popIn = {
  initial: { opacity: 0, scale: 0.96 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.98 },
  transition: { duration: DUR.base, ease: EASE_EXPO },
};

/** scrollIntoView behaviour that honours reduced motion — JS smooth
 * scrolls bypass the CSS kill-switch, so they ask here. */
export function scrollBehavior(reduced: boolean): ScrollBehavior {
  return reduced ? 'auto' : 'smooth';
}
