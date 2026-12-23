import { describe, expect, it } from 'vitest';
import { computeProgress, EMPTY_SIGNALS, type ProjectSignals } from './progress';
import { lifecycleOf, promoAssets, stageEmptyLine } from './lifecycle';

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

  it('stage band is the owner phase band: prep evidence in Development is still Writing', () => {
    expect(life({ scripts: 1, budget_lines: 1 }).stage).toBe('writing');
    expect(life({ scripts: 1, budget_lines: 1, locations: 2, breakdown_elements: 40 }).stage).toBe('writing');
    expect(life({ status: 'pre-production', scripts: 1, budget_lines: 1, locations: 2 }).stage).toBe('prep');
  });

  it('a shoot date never moves the stage; the owner phase does', () => {
    expect(life({ scripts: 1, shoot_start: '2026-12-13' }).stage).toBe('writing');
    expect(life({ scripts: 1, shoot_start: '2026-12-01' }).stage).toBe('writing');
    expect(life({ status: 'pre-production', scenes: 10, scenes_wrapped: 1, shoot_start: '2026-12-01' }).stage).toBe('prep');
    expect(life({ status: 'production' }).stage).toBe('shoot');
  });

  it('post, finishing, release subdivide their phases; stray evidence never leaps', () => {
    expect(life({ status: 'post-production', cuts: 1 }).stage).toBe('post');
    expect(life({ status: 'post-production', cuts: 1, cuts_locked: 1 }).stage).toBe('finishing');
    expect(life({ status: 'post-production', stages: 7, stages_done: 0 }).stage).toBe('post');
    expect(life({ status: 'delivery', deliverables: 2, deliverables_done: 2 }).stage).toBe('release');
    expect(life({ campaigns: 3 }).stage).not.toBe('release');
    expect(life({ visibility: 'public' }).stage).not.toBe('release');
    expect(life({ cuts: 1, cuts_locked: 1 }).stage).toBe('spark');
  });

  it('portfolio and festival are track evidence only, never a stage', () => {
    expect(life({ portfolio: 1 }).stage).toBe('spark');
    const prep = life({ status: 'pre-production', scripts: 1, portfolio: 1, festivals_submitted: 2 });
    expect(prep.stage).toBe('prep');
    expect(prep.tracks.find((x) => x.id === 'selling')!.evidence).toContain('in the portfolio');
    expect(prep.evidence.join(' ')).not.toContain('portfolio');
    expect(life({ status: 'delivery', portfolio: 1 }).stage).toBe('release');
  });

  it('a key-art step done in Prep is Assets started, not Finishing', () => {
    const l = life({
      status: 'pre-production', scripts: 1,
      finish: [{ id: '1', key: 'key-art', kind: 'deliverable', status: 'done', assigned_to: null, blockers: [] }] as ProjectSignals['finish'],
    });
    expect(l.stage).toBe('prep');
    expect(l.tracks.find((x) => x.id === 'assets')!.state).toBe('started');
    // The master path moving in Post is Finishing; an asset step alone is not.
    const assetOnly = life({
      status: 'post-production', cuts: 1,
      finish: [{ id: '1', key: 'key-art', kind: 'deliverable', status: 'done', assigned_to: null, blockers: [] }] as ProjectSignals['finish'],
    });
    expect(assetOnly.stage).toBe('post');
    const masterPath = life({
      status: 'post-production', cuts: 1,
      finish: [{ id: '1', key: 'picture-lock', kind: 'stage', status: 'done', assigned_to: null, blockers: [] }] as ProjectSignals['finish'],
    });
    expect(masterPath.stage).toBe('finishing');
  });

  it('Pre-production shape reads Prep, next press Bring in your crew (Dec 12 regression)', () => {
    const l = life({
      status: 'pre-production', logline: true, scripts: 1, scenes: 184, characters: 77,
      media: 1, media_shared: 1, cast_roles: 77, cast_roles_cast: 0,
      budget_lines: 19, breakdown_elements: 300, deliverables: 9, deliverables_done: 0, portfolio: 1,
    });
    expect(l.stage).toBe('prep');
    expect(l.stageLabel).toBe('Prep');
    expect(l.next?.milestoneId).toBe('crew');
    expect(l.next?.label).toBe('Bring in your crew');
    expect(l.then.map((x) => x.milestoneId)).toEqual(['casting', 'casting-complete']);
    // No tick that was not earned: Writing is open at 2/5 (beats, references).
    const writing = l.stages.find((s) => s.id === 'writing')!;
    expect(writing).toMatchObject({ state: 'open', earned: false, done: 3, total: 5 });
    expect(l.stages.filter((s) => s.state === 'done').map((s) => s.id)).toEqual(['spark']);
    expect(l.spine.find((b) => b.id === 'prep')).toMatchObject({ state: 'current', done: 2, total: 12 });
    expect(l.spine.find((b) => b.id === 'write')).toMatchObject({ state: 'open', done: 3, total: 5 });
    expect(l.behind.map((b) => b.milestoneId)).toEqual(['beats', 'references']);
    expect(l.evidence[0]).toContain('breakdown elements');
    expect(l.evidence.join(' ')).toContain('0 of 77 roles cast');
    expect(l.phaseLabel).toBeNull();
  });

  it('invariant: stage band always equals the owner phase band; a tick is always earned', () => {
    const bandOf: Record<string, string[]> = {
      concept: ['spark', 'shaping', 'writing'], 'pre-production': ['prep'], production: ['shoot'],
      'post-production': ['post', 'finishing'], delivery: ['release', 'selling'],
    };
    const patches: Array<Partial<ProjectSignals>> = [
      {}, { portfolio: 2, festivals_submitted: 1, deals_signed: 1, campaigns_live: 1 },
      { cuts: 2, cuts_locked: 1, stages: 7, stages_done: 7, deliverables: 9, deliverables_done: 9 },
      { scripts: 1, scenes: 50, scenes_wrapped: 50, shoot_start: '2020-01-01', breakdown_elements: 9, budget_lines: 9 },
      { logline: true, media: 9, beats: 3, characters: 4, festivals_accepted: 1 },
    ];
    for (const status of Object.keys(bandOf)) {
      for (const patch of patches) {
        const l = life({ ...patch, status });
        expect(bandOf[status], `${status} ${JSON.stringify(patch)}`).toContain(l.stage);
        for (const s of l.stages) {
          if (s.state === 'done') expect(s.earned, s.id).toBe(true);
          if (s.earned) expect(s.done).toBe(s.total);
        }
        for (const b of l.spine) if (b.state === 'done') expect(b.earned, b.id).toBe(true);
      }
    }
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

  it('D2: world, boards and pitch are Shaping material with rungs, not milestones', () => {
    expect(life({ world_entries: 3 }).stage).toBe('shaping');
    expect(life({ boards: 1 }).stage).toBe('shaping');
    const l = life({ logline: true, world_entries: 3, boards: 2 });
    expect(l.rungs.map((r) => [r.id, r.done])).toEqual([['world', true], ['boards', true], ['pitch', false]]);
    expect(l.rungs[0].evidence).toContain('3 entries');
    expect(l.evidence.join(' ')).toContain('3 world entries');
    expect(l.tracks.find((x) => x.id === 'story')!.evidence).toContain('2 boards');
    // Rungs never enter the milestone totals.
    const s = signals({ world_entries: 3, boards: 2, pitch_boards: 1 });
    expect(computeProgress(s).totals).toEqual(computeProgress(signals()).totals);
  });

  it('D3: open posts and candidates start the People track with evidence', () => {
    const people = life({ job_posts_open: 2, casting_candidates: 3 }).tracks.find((x) => x.id === 'people')!;
    expect(people.state).toBe('started');
    expect(people.evidence).toContain('2 open posts');
    expect(people.evidence).toContain('3 candidates');
  });

  it('D5: Selling subdivides Delivery — signed/accepted/live, never a merely planned campaign', () => {
    expect(life({ status: 'delivery', deals_signed: 1 }).stage).toBe('selling');
    expect(life({ status: 'delivery', festivals_accepted: 1 }).stage).toBe('selling');
    expect(life({ status: 'delivery', campaigns: 2, campaigns_live: 1 }).stage).toBe('selling');
    expect(life({ status: 'delivery', campaigns: 2 }).stage).toBe('release');
    expect(life({ status: 'delivery', deals_open: 1, festivals_planned: 2 }).stage).toBe('release');
    // A signed deal before Delivery is track evidence, not a stage leap.
    expect(life({ status: 'pre-production', deals_signed: 1 }).stage).toBe('prep');
    const l = life({ status: 'delivery', deals_signed: 1, selling_deadline: 'answer due in 5 days' });
    expect(l.stageLabel).toBe('Selling');
    expect(l.stages).toHaveLength(9);
    expect(l.next?.detail).toContain('answer due in 5 days');
    const track = l.tracks.find((x) => x.id === 'selling')!;
    expect(track.state).toBe('ready');
    expect(track.evidence).toContain('1 signed deal');
  });

  it('D4: promo assets read the finishing path; live campaigns show in Assets', () => {
    const s = signals({
      campaigns: 2, campaigns_live: 1, campaigns_dated: 2,
      finish: [
        { id: '1', key: 'key-art', kind: 'deliverable', status: 'done', assigned_to: null, blockers: [] },
        { id: '2', key: 'trailer', kind: 'deliverable', status: 'todo', assigned_to: null, blockers: [] },
      ] as ProjectSignals['finish'],
    });
    const assets = promoAssets(s);
    expect(assets.find((x) => x.key === 'key-art')?.state).toBe('done');
    expect(assets.find((x) => x.key === 'trailer')?.state).toBe('waiting');
    expect(assets.find((x) => x.key === 'social-cut')?.state).toBe('not-on-path');
    const track = lifecycleOf(s, computeProgress(s), '2026-12-12')!.tracks.find((x) => x.id === 'assets')!;
    expect(track.evidence).toContain('1 live');
    expect(track.evidence).toContain('2 dated');
  });

  it('D2: stage empty lines name the stage early and go quiet later', () => {
    expect(stageEmptyLine('shaping', 'story')).toContain('shaping');
    expect(stageEmptyLine('spark', 'pitch')).toContain('can wait');
    expect(stageEmptyLine('prep', 'story')).toBeNull();
    expect(stageEmptyLine('release', 'boards')).toBeNull();
  });
});
