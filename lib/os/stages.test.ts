import { describe, it, expect } from 'vitest';
import { NO_STAGE_OVERRIDES, setLabel, setSkipped, toStageOverrides, withStageOverrides } from './stages';
import { phasesFor, type FormatRules } from './phases';

const base: FormatRules = { phase_labels: { production: { label: 'Shoot', abbr: 'SHOOT' } }, skip_phases: [], skip_milestones: ['x'], approval_gates: [] };

describe('stage overrides', () => {
  it('reads only what is valid, and never skips the first or last phase', () => {
    expect(toStageOverrides({ skip_phases: ['development', 'delivery', 'post-production', 'nonsense'], phase_labels: { production: { label: 'Principal', abbr: 'PRIN' }, bad: { label: 'x' } } }))
      .toEqual({ skip_phases: ['post-production'], phase_labels: { production: { label: 'Principal', abbr: 'PRIN' } } });
    expect(toStageOverrides(null)).toEqual(NO_STAGE_OVERRIDES);
    expect(toStageOverrides('x')).toEqual(NO_STAGE_OVERRIDES);
  });
  it('lays the project over its format, and leaves the format alone when there is nothing', () => {
    expect(withStageOverrides(base, NO_STAGE_OVERRIDES)).toBe(base);
    expect(withStageOverrides(null, NO_STAGE_OVERRIDES)).toBeNull();
    const merged = withStageOverrides(base, { skip_phases: ['pre-production'], phase_labels: { delivery: { label: 'Release', abbr: 'REL' } } })!;
    expect(merged.skip_milestones).toEqual(['x']);
    expect(phasesFor(merged).map((p) => p.label)).toEqual(['Development', 'Shoot', 'Post-Production', 'Release']);
  });
  it('works from a format of its own (none)', () => {
    const merged = withStageOverrides(null, { skip_phases: ['post-production'], phase_labels: {} })!;
    expect(phasesFor(merged).map((p) => p.id)).toEqual(['development', 'pre-production', 'production', 'delivery']);
  });
  it('skips and renames from the owner\'s controls', () => {
    let o = setSkipped(NO_STAGE_OVERRIDES, 'pre-production', true);
    o = setSkipped(o, 'development', true);
    expect(o.skip_phases).toEqual(['pre-production']);
    expect(setSkipped(o, 'pre-production', false).skip_phases).toEqual([]);
    o = setLabel(o, 'production', '  Principal photography  ');
    expect(o.phase_labels.production).toEqual({ label: 'Principal photography', abbr: 'PRINC' });
    expect(setLabel(o, 'production', '   ').phase_labels).toEqual({});
  });
});
