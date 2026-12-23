import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// BACKLOG 3.68: a surface that swaps a placeholder for its own content on a data wait holds the placeholder for the
// minimum (`useLoadingHold`), so a fast answer never reads as a flicker. `next/dynamic` loaders cannot hold.
const admin = readdirSync('app/(suite)/admin', { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('page.tsx'))
  .map((f) => join('app/(suite)/admin', f))
  .filter((f) => /<SkeletonList\b/.test(readFileSync(f, 'utf8')));

const surfaces = [
  ...admin,
  'components/admin/CatalogueFeed.tsx',
  'components/studio/CharacterBible.tsx',
  'components/studio/CastingBoard.tsx',
  'components/film/EntityCard.tsx',
  'components/hub/SupportThread.tsx',
  'components/studio/production/MoneyView.tsx',
];

describe('loading hold adoption', () => {
  it('finds the admin lists', () => { expect(admin.length).toBeGreaterThanOrEqual(14); });
  it.each(surfaces)('%s holds its placeholder', (file) => {
    expect(readFileSync(file, 'utf8')).toMatch(/useLoadingHold\(/);
  });
});
