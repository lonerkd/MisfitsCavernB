import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BASELINE_PATH, census, countRawControls, growth, totals } from './primitive-adoption.mjs';

// The adoption ratchet: raw controls outside components/ui may only shrink.
// A new raw <button> fails here; migrating one to <Button> and re-recording
// the baseline (node scripts/primitive-adoption.mjs --write) is the fix.
describe('primitive adoption ratchet', () => {
  it('counts raw controls, motion buttons included, primitives excluded by shape', () => {
    expect(countRawControls('<button>a</button><motion.button>b</motion.button><input /><select></select><textarea />'))
      .toEqual({ button: 2, input: 1, select: 1, textarea: 1 });
    expect(countRawControls('<Button>a</Button><Input /><Select /><Textarea />')).toEqual({});
  });

  it('growth names every file and tag past its allowance', () => {
    expect(growth({ 'a.tsx': { button: 2 } }, { 'a.tsx': { button: 1 } })).toEqual(['a.tsx › <button> (1 → 2)']);
    expect(growth({ 'new.tsx': { input: 1 } }, {})).toEqual(['new.tsx › <input> (0 → 1)']);
    expect(growth({ 'a.tsx': { button: 1 } }, { 'a.tsx': { button: 3 } })).toEqual([]);
  });

  it('the suite is at or under its recorded baseline', () => {
    const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8'));
    const current = census();
    expect(growth(current, baseline)).toEqual([]);
    // The baseline is a ceiling with a direction: it must not sit above the
    // real count either, or the slack becomes room to grow back into.
    expect(totals(current).all).toBeLessThanOrEqual(totals(baseline).all);
  });
});
