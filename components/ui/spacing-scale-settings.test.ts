import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The design pass puts surfaces on the 2px spacing scale (design-tokens.md).
// Each batch adds its CSS modules here; an off-scale padding/margin/gap
// written back into one fails.
const SCALE = new Set([0, 2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48]);
const ON_THE_SCALE = [
  'app/(suite)/settings/settings.module.css',
  'app/(suite)/profile/profile.module.css',
  'app/(suite)/crew/crew.module.css',
  'components/availability/away.module.css',
  'app/(suite)/crew/[id]/member.module.css',
];

describe('styles on the spacing scale', () => {
  for (const f of ON_THE_SCALE) {
    it(f, () => {
      const css = readFileSync(join(process.cwd(), f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      const bad: string[] = [];
      for (const m of css.matchAll(/(?:padding|margin|gap)[a-z-]*\s*:\s*([^;}]+)/g)) {
        if (/var\(|calc\(|clamp\(|min\(|max\(/.test(m[1])) continue;
        for (const px of m[1].matchAll(/(-?\d+(?:\.\d+)?)px/g)) if (!SCALE.has(Math.abs(+px[1]))) bad.push(m[0]);
      }
      expect(bad).toEqual([]);
    });
  }
});
