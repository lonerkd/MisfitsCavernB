import { describe, expect, it } from 'vitest';
import { computeProgress, EMPTY_SIGNALS, type ProjectSignals } from './progress';
import { lifecycleOf } from './lifecycle';

const signals = (patch: Partial<ProjectSignals> = {}): ProjectSignals =>
  ({ ...EMPTY_SIGNALS, status: 'concept', project_type: 'Short Film', ...patch });
const life = (patch: Partial<ProjectSignals> = {}, today = '2026-12-12') => {
  const s = signals(patch);
  return lifecycleOf(s, computeProgress(s), today)!;
};

describe('lifecycleOf', () => {
  it('empty project is Spark, next press is the logline, tracks untouched', () => {
    const l = life();
    expect(l.stage).toBe('spark');
    expect(l.next?.milestoneId).toBe('logline');
    expect(l.tracks.every((t) => t.state === 'not-started')).toBe(true);
  });

  it('logline only is Shaping, next beats (idea-first order)', () => {
    const l = life({ logline: true });
    expect(l.stage).toBe('shaping');
    expect(l.next?.milestoneId).toBe('beats');
    expect(l.then.map((t) => t.milestoneId)).toEqual(['characters', 'references']);
  });

  it('partial beats carry progress', () => {
    const l = life({ logline: true, beats: 2 });
    expect(l.stage).toBe('shaping');
    expect(l.next).toMatchObject({ milestoneId: 'beats', progress: { value: 2, of: 3 } });
  });

  it('beats alone reach Writing; ladder order is script, characters, references', () => {
    const l = life({ beats: 3 });
    expect(l.stage).toBe('writing');
    expect(l.next?.milestoneId).toBe('script');
    expect(l.then.map((t) => t.milestoneId)).toEqual(['characters', 'references']);
  });

  it('one prep record is not Prep; two independent evidences are', () => {
    expect(life({ scripts: 1, budget_lines: 1 }).stage).toBe('writing');
    expect(life({ scripts: 1, budget_lines: 1, locations: 2 }).stage).toBe('prep');
  });

  it('shoot starts on the day, not before; wrapped scenes count regardless', () => {
    expect(life({ scripts: 1, shoot_start: '2026-12-13' }).stage).toBe('writing');
    expect(life({ scripts: 1, shoot_start: '2026-12-12' }).stage).toBe('shoot');
    expect(life({ scenes: 10, scenes_wrapped: 1 }).stage).toBe('shoot');
  });

  it('post, finishing, release by furthest evidence; campaigns and visibility alone never release', () => {
    expect(life({ cuts: 1 }).stage).toBe('post');
    expect(life({ cuts: 1, cuts_locked: 1 }).stage).toBe('finishing');
    expect(life({ deliverables: 2, deliverables_done: 2 }).stage).toBe('release');
    expect(life({ campaigns: 3 }).stage).not.toBe('release');
    expect(life({ visibility: 'public' }).stage).not.toBe('release');
  });

  it('format-skipped milestones are skipped; unphased format has no lifecycle', () => {
    const s = signals({ format: { phase_labels: {}, skip_phases: [], skip_milestones: [], phased: false } });
    expect(lifecycleOf(s, computeProgress(s), '2026-12-12')).toBeNull();
  });

  it('tracks carry count-backed evidence', () => {
    const l = life({ cast_roles: 5, cast_roles_cast: 2, crew_confirmed: 1 });
    const people = l.tracks.find((t) => t.id === 'people')!;
    expect(people.state).toBe('started');
    expect(people.evidence).toContain('2 of 5');
    const assets = life({
      finish: [
        { id: '1', key: 'key-art', kind: 'deliverable', status: 'done', assigned_to: null, blockers: [] },
        { id: '2', key: 'trailer', kind: 'deliverable', status: 'done', assigned_to: null, blockers: [] },
      ] as ProjectSignals['finish'],
    }).tracks.find((t) => t.id === 'assets')!;
    expect(assets.state).toBe('ready');
  });

  it('is deterministic and evidence contains its counts', () => {
    const patch = { logline: true, beats: 2, characters: 3, media: 12 };
    expect(life(patch)).toEqual(life(patch));
    expect(life(patch).evidence.join(' ')).toContain('12 references');
  });
});
