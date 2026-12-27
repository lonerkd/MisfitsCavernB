// The design census ratchet: the committed counts in
// .cavern-intelligence/design-census.json are the ceiling. A count that
// grew fails here (that is the degradation the design upgrade exists to
// stop). A count that shrank no longer fails here: a pull request is judged
// against its merge base by scripts/ratchet-compare.mjs, so it never has to
// rewrite this file (which made every two shrinking PRs conflict). Whoever next
// runs `npm run design:census` records the shrinks. Same wiring as
// island-coverage: the env var writes, and it is ignored in CI.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CENSUS_FILE, census, growth, readRepo, renderCensus } from './design-census.mjs';

const ROOT = process.cwd();
const writing = process.env.UPDATE_DESIGN_CENSUS === '1' && !process.env.CI;

describe('census counting', () => {
  it('counts literals, raw controls, shadows, icons and sub-11 type', () => {
    const files = new Map([
      ['app/globals.css', ':root { --accent: #e8431a; --s-1: 2px; }'],
      ['app/page.tsx', `
        export const A = () => <div>
          <button style={{ color: '#fff', background: 'rgba(232, 67, 26, 0.2)', padding: 14, fontSize: 'max(9px, var(--mc-min-font, 0px))', boxShadow: '0 4px 16px rgba(0,0,0,0.4)' }} />
          <input /><select /><textarea />
          <Icon size={13} /><Icon size={14} />
          <Icon size={14} strokeWidth={1.6} /><Icon size={14} strokeWidth={1.5} />
          <div style={{ transition: 'opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1)', backdropFilter: 'blur(14px)' }} />
          <div className="skeleton" />
          <div className="skeleton mb-2" />
          <div className={'tile skeleton'} />
          <div className="skeletonCard" />
          <p>one — two</p>
          {/* a — in a comment does not count */}
        </div>; const tr = { duration: 0.3, ease: [0.16, 1, 0.3, 1] };`],
      ['components/ui/Button.tsx', 'export const B = () => <button />;'],
      ['components/x.module.css', '.a { color: #123456; margin: 7px; font-size: 1.8rem; }'],
      ['lib/themes.ts', "export const t = { accent: '#e8431a' };"],
    ]);
    const c = census(files, { 'a.tsx': { 'no-restricted-syntax': { count: 2 }, 'no-unused-vars': { count: 3 } } });
    expect(c.literalColoursTsx).toBe(3);
    expect(c.literalColoursCss).toBe(1);
    expect(c.literalColoursLib).toBe(1);
    expect(c.accentLiterals).toBe(2);
    expect(c.scrimLiterals).toBe(1);
    expect(c.offScaleSpacing).toBe(2);
    expect(c.rawButton).toBe(1);
    expect(c.rawInput).toBe(1);
    expect(c.rawSelect).toBe(1);
    expect(c.rawTextarea).toBe(1);
    expect(c.shadowRecipes).toBe(1);
    expect(c.iconSizes).toBe(2);
    expect(c.offScaleIcons).toBe(1);
    expect(c.sub11FontSizes).toBe(1);
    expect(c.remFontSizes).toBe(1);
    expect(c.deadTokens).toBe(1);
    expect(c.adHocLoaders).toBe(0);
    expect(c.textOnlyLoading).toBe(0);
    expect(c.adHocSkeletons).toBe(3);
    expect(c.designSuppressions).toBe(2);
    expect(c.suppressionsTotal).toBe(5);
    expect(c.bareDurations).toBe(1);
    expect(c.blurRadii).toBe(1);
    expect(c.easeLiterals).toBe(2);
    expect(c.framerDurations).toBe(1);
    expect(c.iconStrokeLiterals).toBe(1);
    expect(c.emDashesInUi).toBe(1);
  });

  it('growth names only the counts that rose', () => {
    expect(growth({ a: 3, b: 1 }, { a: 2, b: 4 })).toEqual(['b']);
  });
});

describe('the committed design census', () => {
  const { files, suppressions } = readRepo(ROOT);
  const current = census(files, suppressions);
  const committedPath = join(ROOT, CENSUS_FILE);

  it.skipIf(writing)('has not grown past the committed ceiling (run `npm run design:census` to record a shrink)', () => {
    expect(existsSync(committedPath), 'run `npm run design:census` to create it').toBe(true);
    const committed = JSON.parse(readFileSync(committedPath, 'utf8'));
    const grew = growth(committed, current);
    expect(grew, `design census grew: ${grew.map((k) => `${k} ${committed[k]} → ${current[k]}`).join(', ')}. Fix the new improvisation instead of recording it.`).toEqual([]);
  });

  it.skipIf(!writing)('writes the committed census', () => {
    writeFileSync(committedPath, renderCensus(current));
  });
});
