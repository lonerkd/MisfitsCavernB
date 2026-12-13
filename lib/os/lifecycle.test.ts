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

  it('D5: Selling is signed/accepted/live — never a merely planned campaign', () => {
    expect(life({ deals_signed: 1 }).stage).toBe('selling');
    expect(life({ festivals_accepted: 1 }).stage).toBe('selling');
    expect(life({ campaigns: 2, campaigns_live: 1 }).stage).toBe('selling');
    expect(life({ campaigns: 2 }).stage).not.toBe('selling');
    expect(life({ deals_open: 1, festivals_planned: 2 }).stage).not.toBe('selling');
    const l = life({ deals_signed: 1, selling_deadline: 'answer due in 5 days' });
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
