import { describe, expect, it } from 'vitest';
import { checkFormat, checkRoles, parseRoles, type FormatInput, checkStages } from './check';
import { MILESTONE_RULES } from '@/lib/os/rules/milestones';

const base: FormatInput = { name: ' Live  Event ', blurb: 'A one-night show.', icon: 'sparkles', script_format: 'treatment', skip_phases: ['post-production'] };

describe('checkFormat', () => {
  it('accepts a good format, tidied', () => {
    expect(checkFormat(base)).toEqual({ ok: true, value: { ...base, name: 'Live Event', approval_gates: [], phase_labels: {}, skip_milestones: [], phased: true } });
  });
  it('says what is wrong, in words', () => {
    expect(checkFormat({ ...base, name: ' ' })).toEqual({ ok: false, error: 'Give the format a name.' });
    expect(checkFormat({ ...base, name: 'x'.repeat(41) })).toMatchObject({ ok: false });
    expect(checkFormat({ ...base, blurb: 'x'.repeat(141) })).toEqual({ ok: false, error: 'Keep the one-line description under 140 characters.' });
    expect(checkFormat({ ...base, icon: 'rocket' as never })).toEqual({ ok: false, error: 'Pick an icon and a script format.' });
  });
  it('refuses a duplicate name, ignoring case', () => {
    expect(checkFormat({ ...base, name: 'feature' }, ['Feature', 'Series'])).toEqual({ ok: false, error: '“feature” is already a format.' });
  });
  it('keeps only the phases a format may skip, once each', () => {
    const r = checkFormat({ ...base, skip_phases: ['production', 'production', 'pre-production', 'delivery' as never] });
    expect(r).toMatchObject({ ok: true, value: { skip_phases: ['pre-production', 'production'] } });
  });
});

describe('approval gates', () => {
  it('keeps gates in phase order and drops duplicates and unknown phases', () => {
    const r = checkFormat({ ...base, skip_phases: [], approval_gates: ['production', 'pre-production', 'production', 'delivery' as never] });
    expect(r).toMatchObject({ ok: true, value: { approval_gates: ['pre-production', 'production'] } });
  });
  it('drops a gate on a phase the format skips, since it would never be reached', () => {
    const r = checkFormat({ ...base, skip_phases: ['production'], approval_gates: ['production', 'pre-production'] });
    expect(r).toMatchObject({ ok: true, value: { approval_gates: ['pre-production'] } });
  });
  it('no gates by default', () => {
    expect(checkFormat(base)).toMatchObject({ ok: true, value: { approval_gates: [] } });
  });
});

describe('the pack editor\'s fields', () => {
  it('keeps phase names (trimmed, abbreviated) and drops empty ones', () => {
    const r = checkFormat({ ...base, phase_labels: { production: { label: '  Principal  photography ', abbr: '' }, delivery: { label: '  ', abbr: 'X' } } });
    expect(r).toMatchObject({ ok: true, value: { phase_labels: { production: { label: 'Principal photography', abbr: 'PRINC' } } } });
    expect(r.ok && r.value.phase_labels?.delivery).toBeUndefined();
    expect(checkFormat({ ...base, phase_labels: { production: { label: 'x'.repeat(31), abbr: '' } } })).toMatchObject({ ok: false });
  });
  it('keeps only milestones that exist, once each', () => {
    const r = checkFormat({ ...base, skip_milestones: ['casting', 'casting', 'not-a-milestone'] });
    expect(r).toMatchObject({ ok: true, value: { skip_milestones: ['casting'] } });
  });
  it('keeps a pack with no phases', () => {
    expect(checkFormat({ ...base, phased: false })).toMatchObject({ ok: true, value: { phased: false } });
  });
});

describe('stages', () => {
  const stage = { id: '', label: ' Rough  Cut ', phase: 'production' as const, milestones: ['wrap-all', 'wrap-all'] };
  const withStages = (stages: FormatInput['stages'], patch: Partial<FormatInput> = {}) => checkFormat({ ...base, skip_phases: [], ...patch, stages });

  it('tidies them and gives a new one an id that is not taken', () => {
    const r = withStages([{ ...stage, id: 'rough-cut', label: 'Old' }, stage]);
    expect(r).toMatchObject({ ok: true, value: { stages: [{ id: 'rough-cut', label: 'Old' }, { id: 'rough-cut-2', label: 'Rough Cut', phase: 'production', milestones: ['wrap-all'] }] } });
  });
  it('leaves the column alone when left out, and clears it when empty', () => {
    const left = checkFormat(base);
    expect(left.ok && 'stages' in left.value).toBe(false);
    expect(withStages([])).toMatchObject({ ok: true, value: { stages: [] } });
  });
  it('matches the database’s limits', () => {
    expect(withStages(Array.from({ length: 13 }, () => stage))).toMatchObject({ ok: false, error: 'A format can have at most 12 stages.' });
    const many = ['wrap-all', ...Array.from({ length: 40 }, (_, i) => `added-own-milestone-${i}`)];
    expect(withStages(Array.from({ length: 12 }, () => ({ ...stage, milestones: many })))).toMatchObject({ ok: false, error: expect.stringContaining('too large') });
  });
  it('refuses what the app would drop or never show', () => {
    expect(withStages([{ ...stage, label: ' ' }])).toMatchObject({ ok: false, error: 'Give stage 1 a name.' });
    expect(withStages([{ ...stage, label: 'x'.repeat(31) }])).toMatchObject({ ok: false });
    expect(withStages([{ ...stage, phase: 'nowhere' as never }])).toMatchObject({ ok: false });
    expect(withStages([{ ...stage, milestones: [] }])).toMatchObject({ ok: false, error: expect.stringContaining('at least one milestone') });
    expect(withStages([stage], { skip_phases: ['production'] })).toMatchObject({ ok: false, error: expect.stringContaining('which this format skips') });
    expect(withStages([{ ...stage, milestones: ['anim-keys'] }])).toMatchObject({ ok: false, error: expect.stringContaining('would never show') });
    expect(withStages([stage], { skip_milestones: ['wrap-all'] })).toMatchObject({ ok: false });
    expect(withStages([{ ...stage, milestones: ['anim-keys'] }], { name: 'Anime' })).toMatchObject({ ok: true });
    expect(withStages([{ ...stage, milestones: ['added-own'] }])).toMatchObject({ ok: false });
    const added = { ...MILESTONE_RULES.find((m) => m.id === 'wrap-all')!, id: 'added-own' };
    expect(checkStages([{ ...stage, milestones: ['added-own'] }], { name: 'Feature', skip_phases: [], skip_milestones: [] }, [...MILESTONE_RULES, added])).toMatchObject({ ok: true });
  });
});

describe('stages against the milestone rules in force', () => {
  const stage = [{ id: 'x', label: 'Cut', phase: 'production' as const, milestones: [MILESTONE_RULES[0].id] }];
  const format = { name: 'Anime', skip_phases: [], skip_milestones: [] };
  it('refuses a stage whose only milestone is switched off, or does not exist', () => {
    const off = MILESTONE_RULES.filter((m) => m.id !== MILESTONE_RULES[0].id);
    expect(checkStages(stage, format, off)).toMatchObject({ ok: false });
    expect(checkStages([{ ...stage[0], milestones: ['added-nothing'] }], format)).toMatchObject({ ok: false });
    expect(checkStages(stage, format)).toMatchObject({ ok: true });
  });
});

describe('the crew roles a format asks for', () => {
  it('parses a typed list, drops blanks and repeats, and refuses a long name or more than eight', () => {
    expect(parseRoles('Director, Producer,\n  First assistant director ,, ')).toEqual(['Director', 'Producer', 'First assistant director']);
    expect(checkRoles(['Director', 'director', ' Producer '])).toEqual({ ok: true, value: ['Director', 'Producer'] });
    expect(checkRoles(['x'.repeat(41)])).toMatchObject({ ok: false });
    expect(checkRoles(Array.from({ length: 9 }, (_, i) => `Role ${i}`))).toMatchObject({ ok: false });
  });
  it('keeps them in the saved format only when they were given', () => {
    expect(checkFormat({ ...base, required_roles: ['Director', 'Director'] })).toMatchObject({ ok: true, value: { required_roles: ['Director'] } });
    const without = checkFormat(base);
    expect(without.ok && 'required_roles' in without.value).toBe(false);
  });
});
