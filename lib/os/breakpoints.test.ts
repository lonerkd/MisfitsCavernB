import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PAGE_WIDTHS } from './breakpoints';

// The page-width scale (lib/os/breakpoints.ts): every `@media` width in a stylesheet or a page's own <style> is 760, 960 or 1100.
// The widths below are the ones that predate the scale. The list may only shrink: moving one onto the scale means deleting its line
// here, and a line left behind after its width is gone fails the test too.
const BASELINE = [
  'app/(suite)/admin/budget-templates/page.module.css: 640',
  'app/(suite)/admin/departments/page.module.css: 640',
  'app/(suite)/editor/loading.tsx: 820',
  'app/(suite)/lounge/loading.tsx: 820',
  'app/(suite)/split/split.module.css: 560',
  'app/(suite)/studio/studio-page.module.css: 640',
  'app/globals.css: 1000',
  'app/globals.css: 460',
  'app/globals.css: 640',
  'app/globals.css: 641',
  'app/globals.css: 820',
  'app/globals.css: 860',
  'components/community/yourDay.module.css: 520',
  'components/island/island.module.css: 1000',
  'components/island/island.module.css: 900',
  'components/path/map.module.css: 640',
  'components/progress/progress.module.css: 560',
  'components/shell/Navigation.tsx: 768',
  'components/shell/Navigation.tsx: 769',
  'components/studio/media/transcript.module.css: 640',
  'components/studio/pitchDeck.module.css: 640',
  'components/studio/production/callsheet.module.css: 560',
  'components/studio/production/onset.module.css: 640',
  'components/studio/production/readiness.module.css: 640',
  'components/studio/studio.module.css: 520',
  'components/studio/studio.module.css: 640',
  'components/studio/studio.module.css: 820',
  'components/studio/toolHeader.module.css: 640',
  'components/ui/breadcrumb.module.css: 640',
];

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(css|tsx)$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });
}

function offenders(): string[] {
  const out = new Set<string>();
  for (const root of ['app', 'components']) {
    for (const p of files(join(process.cwd(), root))) {
      const src = readFileSync(p, 'utf8');
      for (const m of src.matchAll(/@media[^{]*/g)) {
        for (const w of m[0].matchAll(/(?:max|min)-width:\s*(\d+)px/g)) {
          if (!(PAGE_WIDTHS as readonly number[]).includes(Number(w[1]))) out.add(`${p.slice(process.cwd().length + 1).replace(/\\\\/g, '/')}: ${w[1]}`);
        }
      }
    }
  }
  return [...out].sort();
}

describe('the page-width scale', () => {
  it('is 760, 960 and 1100', () => {
    expect([...PAGE_WIDTHS]).toEqual([760, 960, 1100]);
  });
  it('has no new @media width outside the scale', () => {
    const extra = offenders().filter((o) => !BASELINE.includes(o));
    expect(extra, 'a new @media width: use 760, 960 or 1100 (lib/os/breakpoints.ts)').toEqual([]);
  });
  it('keeps its baseline honest: a width moved onto the scale is deleted from the list', () => {
    const now = offenders();
    expect(BASELINE.filter((b) => !now.includes(b))).toEqual([]);
  });
});
