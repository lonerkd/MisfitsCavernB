import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// Route loaders belong to the pixel loader family (suite polish P1, Dec 3
// 2026): the mark up top and the shared .skeleton shimmer for every ghost,
// composed through the Skeleton primitive (loading system, 3.68 slice 3).
// The hand-rolled rgba blocks these pins replaced never shimmered — they sat
// as flat grey slabs while real .skeleton surfaces moved — and Projects and
// Editor promised nothing but the mark, so the suite's two most structural
// pages jumped in from near-blank.
const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

const LOADERS = {
  root: 'app/loading.tsx',
  studio: 'app/(suite)/studio/loading.tsx',
  settings: 'app/(suite)/settings/loading.tsx',
  projects: 'app/(suite)/projects/loading.tsx',
  portfolio: 'app/(suite)/portfolio/loading.tsx',
  lounge: 'app/(suite)/lounge/loading.tsx',
  jobs: 'app/(suite)/jobs/loading.tsx',
  editor: 'app/(suite)/editor/loading.tsx',
  crew: 'app/(suite)/crew/loading.tsx',
  profile: 'app/(suite)/profile/loading.tsx',
} as const;
type LoaderName = keyof typeof LOADERS;
const sources = Object.fromEntries(
  Object.entries(LOADERS).map(([name, path]) => [name, read(path)]),
) as Record<LoaderName, string>;

describe('route loaders belong to the family', () => {
  it('every route loader shows the pixel mark', () => {
    for (const [name, src] of Object.entries(sources)) {
      expect(src, name).toContain('PixelLoader');
    }
  });

  it('no route loader paints a ghost with a hand-rolled background — the .skeleton shimmer instead', () => {
    for (const [name, src] of Object.entries(sources)) {
      expect(src, name).not.toMatch(/background:\s*'rgba\(var\(--ink-rgb\)/);
    }
  });

  it('every skeleton loader composes the Skeleton primitive (the shared .skeleton shimmer)', () => {
    const skeletonLoaders: LoaderName[] = [
      'studio', 'settings', 'projects', 'portfolio',
      'lounge', 'jobs', 'editor', 'crew', 'profile',
    ];
    for (const name of skeletonLoaders) {
      expect(sources[name], name).toContain('<Skeleton ');
      expect(sources[name], name).not.toContain('className="skeleton"');
    }
  });

  it('the Studio loader carries no dead keyframes', () => {
    expect(sources.studio).not.toContain('mc-pulse');
  });

  it('the Studio loader header wraps instead of colliding on a narrow frame', () => {
    expect(sources.studio).toContain("flexWrap: 'wrap'");
  });

  it('Projects promises the board frame: phase columns at the board’s own width', () => {
    expect(sources.projects).toContain('width: 260');
  });

  it('Editor promises the editor frame: nav and panels at their real widths', () => {
    expect(sources.editor).toContain('width: 248');
    expect(sources.editor).toContain('width: 272');
  });

  it('the Lounge loader branches on the page’s own phone split', () => {
    expect(sources.lounge).toContain('(max-width: 820px), (pointer: coarse) and (max-height: 500px)');
    expect(sources.lounge).toContain('p1-lounge-split');
    expect(sources.lounge).toContain('p1-lounge-phone');
  });

  it('the Editor loader makes the same phone branch for its side panels', () => {
    expect(sources.editor).toContain('(max-width: 820px), (pointer: coarse) and (max-height: 500px)');
    expect(sources.editor).toContain('p1-editor-side');
  });
});
