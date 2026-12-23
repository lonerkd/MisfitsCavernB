import { describe, it, expect } from 'vitest';
import { MAX_COMPANIONS, composeRules, gatesFor, setPack, toPacks } from './packs';
import { phasesFor, type FormatRules } from './phases';

const film: FormatRules = { phase_labels: {}, skip_phases: [], skip_milestones: [], approval_gates: ['production'] };
const podcast: FormatRules = {
  phase_labels: { production: { label: 'Recording', abbr: 'REC' }, 'pre-production': { label: 'Prep', abbr: 'PREP' } },
  skip_phases: ['pre-production'], skip_milestones: ['casting', 'shots'], approval_gates: [],
};
const musicVideo: FormatRules = { phase_labels: { production: { label: 'Shoot', abbr: 'SHOOT' } }, skip_phases: ['pre-production'], skip_milestones: ['casting'], approval_gates: [] };

describe('pack composition', () => {
  it('reads companions defensively', () => {
    expect(toPacks(['Podcast', ' podcast ', 'Feature', 3, '', 'Series'], 'feature')).toEqual(['Podcast', 'Series']);
    expect(toPacks(['a', 'b', 'c', 'd', 'e'])).toHaveLength(MAX_COMPANIONS);
    expect(toPacks(null)).toEqual([]);
    expect(toPacks('Podcast')).toEqual([]);
  });
  it('leaves the main rules alone with no companions', () => {
    expect(composeRules(film, [])).toBe(film);
    expect(composeRules(null, [])).toBeNull();
  });
  it('keeps a phase when any pack keeps it, and drops one only when all do', () => {
    const fp = composeRules(film, [podcast])!;
    expect(phasesFor(fp).map((p) => p.id)).toContain('pre-production');
    const mp = composeRules(musicVideo, [podcast])!;
    expect(mp.skip_phases).toEqual(['pre-production']);
    expect(phasesFor(mp).map((p) => p.label)).toEqual(['Development', 'Shoot', 'Post-Production', 'Delivery']);
  });
  it('drops a milestone only when every pack drops it, and never takes a companion\'s names over the main pack\'s', () => {
    expect(composeRules(musicVideo, [podcast])!.skip_milestones).toEqual(['casting']);
    expect(composeRules(film, [podcast])!.skip_milestones).toEqual([]);
    expect(composeRules(film, [podcast])!.phase_labels).toEqual({});
  });
  it('lets a companion name a phase the main pack skips but it keeps', () => {
    const fm = composeRules(musicVideo, [{ ...film, phase_labels: { 'pre-production': { label: 'Prep', abbr: 'PREP' } } }])!;
    expect(fm.skip_phases).toEqual([]);
    expect(fm.phase_labels['pre-production']?.label).toBe('Prep');
  });
  it('keeps the main format\'s approval gates', () => {
    expect(composeRules(film, [podcast])!.approval_gates).toEqual(['production']);
  });
  it('works with no main rules, and phased only when every pack is a space with no phases', () => {
    expect(composeRules(null, [podcast])!.skip_phases).toEqual([]);
    expect(composeRules({ ...film, phased: false }, [{ ...film, phased: false }])!.phased).toBe(false);
    expect(composeRules({ ...film, phased: false }, [film])!.phased).toBeUndefined();
  });
  it('ticks companions on and off', () => {
    expect(setPack([], 'Podcast', true, 'Feature')).toEqual(['Podcast']);
    expect(setPack(['Podcast'], 'Podcast', false)).toEqual([]);
    expect(setPack([], 'Feature', true, 'Feature')).toEqual([]);
  });
});

describe('approval gates across packs', () => {
  it('unions the main format\'s gates with its companions\', in phase order', () => {
    expect(gatesFor(['production'], [['pre-production'], undefined, ['production']])).toEqual(['pre-production', 'production']);
    expect(gatesFor(undefined, [])).toEqual([]);
  });
});
