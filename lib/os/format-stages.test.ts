import { describe, it, expect } from 'vitest';
import { toFormatRules, toFormatStages, type FormatRules } from './phases';
import { computeProgress, EMPTY_SIGNALS, type ProjectSignals } from './progress';
import { lifecycleOf } from './lifecycle';

const STAGES = [
  { id: 'storyboard', label: 'Storyboard', phase: 'pre-production', milestones: ['anim-board'] },
  { id: 'layout', label: 'Layout', phase: 'pre-production', milestones: ['anim-layout'] },
  { id: 'animation', label: 'Animation', phase: 'production', milestones: ['anim-keys', 'anim-inbetween'] },
  { id: 'compositing', label: 'Compositing', phase: 'post-production', milestones: ['anim-composited'] },
];
const rules = (): FormatRules => toFormatRules({ phase_labels: {}, skip_phases: [], skip_milestones: ['locations', 'permits', 'call-sheet', 'wrap-first', 'wrap-all'], stages: STAGES })!;
const at = (status: string, patch: Partial<ProjectSignals> = {}): ProjectSignals =>
  ({ ...EMPTY_SIGNALS, status, project_type: 'Anime', format: rules(), ...patch } as ProjectSignals);
const life = (s: ProjectSignals) => lifecycleOf(s, computeProgress(s), '2026-12-20')!;

describe('reading a format’s stages', () => {
  it('keeps well-formed stages in order and drops malformed ones', () => {
    const read = toFormatStages([
      ...STAGES, { id: 'storyboard', label: 'Dupe', phase: 'production', milestones: ['x'] },
      { id: 'Bad Id', label: 'x', phase: 'production', milestones: ['x'] }, { id: 'nophase', label: 'x', phase: 'nowhere', milestones: ['x'] },
      { id: 'empty', label: 'x', phase: 'production', milestones: [] }, 'junk', null,
    ]);
    expect(read.map((x) => x.id)).toEqual(['storyboard', 'layout', 'animation', 'compositing']);
    expect(toFormatStages('nope')).toEqual([]);
  });
  it('a format without stages reads exactly as before', () => {
    expect(toFormatRules({ phase_labels: {}, skip_phases: [], skip_milestones: [] })!.stages).toBeUndefined();
  });
});

describe('the stage a project is in', () => {
  it('is the first still open inside the current phase, and closes as milestones are done', () => {
    const board = { item_tally: { episode: { 'Storyboard approved': 2 } } };
    const l1 = life(at('pre-production', { item_tally: { episode: { Scripting: 2 } } }));
    expect(l1.formatStages.find((x) => x.state === 'current')!.id).toBe('storyboard');
    expect(l1.spine.find((b) => b.id === 'prep')!.subLabel).toBe('Storyboard');
    const l2 = life(at('pre-production', board));
    expect(l2.formatStages.find((x) => x.id === 'storyboard')!.state).toBe('done');
    expect(l2.formatStages.find((x) => x.state === 'current')!.id).toBe('layout');
    expect(l2.spine.find((b) => b.id === 'prep')!.subLabel).toBe('Layout');
  });
  it('lists stages of later phases as ahead, with how far their milestones are', () => {
    const l = life(at('pre-production', { item_tally: { cut: { Keyed: 1, 'Laid out': 1 } } }));
    const anim = l.formatStages.find((x) => x.id === 'animation')!;
    expect(anim.state).toBe('ahead');
    expect(anim.total).toBe(2);
  });
  it('a format with no stages has none, and the spine keeps its own sub-states', () => {
    const s = { ...at('pre-production'), format: toFormatRules({ phase_labels: {}, skip_phases: [], skip_milestones: [] }) } as ProjectSignals;
    expect(life(s).formatStages).toEqual([]);
  });
});

describe('the Animation and Anime milestones', () => {
  it('belong to the two formats and to no other', () => {
    const anime = computeProgress(at('production')).phases.flatMap((p) => p.milestones).map((m) => m.id);
    expect(anime).toEqual(expect.arrayContaining(['anim-board', 'anim-layout', 'anim-keys', 'anim-inbetween', 'anim-colour', 'anim-composited', 'anim-delivered']));
    const film = computeProgress({ ...EMPTY_SIGNALS, status: 'production', project_type: 'Feature' } as ProjectSignals).phases.flatMap((p) => p.milestones).map((m) => m.id);
    expect(film.some((id) => id.startsWith('anim-'))).toBe(false);
  });
  it('read how far every cut has come', () => {
    const m = (tally: ProjectSignals['item_tally']) => computeProgress(at('post-production', { item_tally: tally })).phases.flatMap((p) => p.milestones);
    expect(m({ cut: { Composited: 2, Coloured: 1 } }).find((x) => x.id === 'anim-composited')!.done).toBe(false);
    expect(m({ cut: { Composited: 3 } }).find((x) => x.id === 'anim-composited')!.done).toBe(true);
    expect(m({ episode: { Delivered: 1 } }).find((x) => x.id === 'anim-delivered')!.done).toBe(true);
  });
});
