// The designed cover for a piece with no picture (BACKLOG 3.58, D1): the title set large in the piece's own
// accent, the Cavern's mark, over a gradient made from the title, so a piece without a still still looks
// intended and two such pieces never look alike. Pure and deterministic (the same title always gets the same
// cover), so the card, the hero and the tests read the same rules.

import { contrastRatio, readableOn } from '@/lib/util/color';

/** An hsl() colour as hex, so the cover's own ground can be measured. */
function hslHex(h: number, sat: number, light: number): string {
  const S = sat / 100, L = light / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number) => Math.round(255 * (L - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** The lightest stop of a cover's gradient for a hue: what its title is read against. */
const groundFor = (hue: number) => hslHex(hue, 38, 13);

function keepOrLighten(hex: string, ground: string): string {
  const moved = readableOn(hex, 3, ground);
  return contrastRatio(moved, hex) === 1 ? hex : moved;
}

/**
 * A piece's accent when it is a plain hex colour, lightened until it reads on the cover's dark ground (a
 * near-black accent set its title black on black: found on the live walk, 2026-12-19); the theme's accent
 * otherwise (never a raw string into CSS).
 */
export function coverAccent(accent: string | null | undefined, ground = groundFor(0)): string {
  const a = (accent ?? '').trim();
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(a) ? keepOrLighten(a, ground) : 'var(--accent)';
}

/** FNV-1a over the title, so the cover is the same on every visit and every device. */
export function titleHash(title: string): number {
  let h = 0x811c9dc5;
  for (const ch of title.trim().toLowerCase()) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export interface TypeCover {
  /** The gradient behind the title. Dark in every theme: a cover is a picture, like a still. */
  background: string;
  /** The title's colour. */
  accent: string;
  /** How large the title is set, in percent of the cover's width (`cqi`): short titles larger. */
  titleSize: number;
}

/** The title's size against its length: a short title fills the frame, a long one wraps over two or three lines. */
export function titleSizeFor(title: string): number {
  const n = title.trim().length;
  if (n <= 4) return 30;
  if (n <= 8) return 20;
  if (n <= 14) return 14;
  if (n <= 24) return 10.5;
  return 8;
}

export function typeCoverOf(title: string, accent?: string | null): TypeCover {
  const h = titleHash(title || 'Untitled');
  const hue = h % 360;
  const angle = 100 + ((h >>> 9) % 140);
  const glowX = 20 + ((h >>> 17) % 60);
  const glowY = 15 + ((h >>> 23) % 45);
  const tint = coverAccent(accent, groundFor(hue));
  return {
    accent: tint,
    titleSize: titleSizeFor(title || 'Untitled'),
    background: [
      `radial-gradient(closest-side at ${glowX}% ${glowY}%, color-mix(in srgb, ${tint} 34%, transparent), transparent 92%)`,
      `linear-gradient(${angle}deg, hsl(${hue} 38% 13%), hsl(${(hue + 42) % 360} 46% 5%))`,
    ].join(', '),
  };
}
