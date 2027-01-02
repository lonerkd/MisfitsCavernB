import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { canAddSteps, oneFileNote, setUpFailure,
  DELIVERABLE_KEYS, FINISH_PATHS, FINISH_STEPS, PIPELINE, STAGE_KEYS,
  blockerPlace, blockerText, finishSteps, isMine, missingSteps, nextStep, parseBlocker, pathBadges, pathFor, refusalText, stepLabel,
  tally, toFinishSignals, type FinishKey, type FinishSignal, lookalikes } from './finish';
import { EMPTY_SIGNALS, computeProgress, toSignals, type ProjectSignals } from './progress';
import { placeHref } from './place-href';
import { TOOLKITS } from '@/lib/roles/toolkit';

const MIGRATION = readFileSync(join(process.cwd(), 'supabase/migrations/20261127000700_finishing_path.sql'), 'utf8');

/** The `after` table of post_step_blockers, read from the migration. */
function sqlAfter(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const m of MIGRATION.matchAll(/\('([a-z-]+)', '\{([a-z,-]*)\}'::text\[\]\)/g)) out[m[1]] = m[2] ? m[2].split(',') : [];
  return out;
}

const sig = (key: FinishKey, status: string, blockers: string[] = [], extra: Partial<FinishSignal> = {}): FinishSignal =>
  ({ id: `id-${key}`, key, kind: FINISH_STEPS[key].kind, status, assigned_to: null, blockers, ...extra });
const signals = (finish: FinishSignal[], more: Partial<ProjectSignals> = {}): ProjectSignals => ({ ...EMPTY_SIGNALS, project_type: 'Feature', finish, ...more });

describe('the step definitions agree with the database', () => {
  it('every key the migration allows is defined here, with the right kind, and nothing else', () => {
    const check = MIGRATION.slice(MIGRATION.indexOf('post_items_step_key_check'), MIGRATION.indexOf('post_items_asset_url_check'));
    const [stagePart, delivPart] = check.split("kind = 'deliverable'");
    const keys = (t: string) => [...t.matchAll(/'([a-z]+(?:-[a-z]+)*)'/g)].map((m) => m[1]).filter((k) => k !== 'stage');
    expect(keys(stagePart).sort()).toEqual([...STAGE_KEYS].sort());
    expect(keys(delivPart).sort()).toEqual([...DELIVERABLE_KEYS].sort());
    for (const k of STAGE_KEYS) expect(FINISH_STEPS[k].kind).toBe('stage');
    for (const k of DELIVERABLE_KEYS) expect(FINISH_STEPS[k].kind).toBe('deliverable');
  });

  it('what each step follows is the database’s list, word for word', () => {
    const after = sqlAfter();
    expect(Object.keys(after).sort()).toEqual(Object.keys(FINISH_STEPS).sort());
    for (const [key, def] of Object.entries(FINISH_STEPS)) expect(def.after, key).toEqual(after[key]);
  });

  it('the steps that need a file are the database’s: every deliverable, and the mix, the grade and the master', () => {
    const assetLine = MIGRATION.split('\n').find((l) => l.includes("p_kind = 'deliverable' or p_key in"))!;
    const stages = [...assetLine.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]).filter((k) => k !== 'deliverable');
    for (const def of Object.values(FINISH_STEPS)) {
      expect(def.asset, def.key).toBe(def.kind === 'deliverable' || stages.includes(def.key));
      if (def.asset) expect(def.assetLabel, def.key).toBeTruthy();
    }
  });

  it('every role named is a real craft in the role model', () => {
    for (const def of Object.values(FINISH_STEPS)) {
      expect(def.roles.length, def.key).toBeGreaterThan(0);
      for (const r of def.roles) expect(TOOLKITS[r], `${r} (${def.key})`).toBeTruthy();
    }
  });
});

describe('each format’s path', () => {
  it('runs stages first, then deliverables, with no step twice, and every step after the steps it follows', () => {
    for (const format of Object.keys(FINISH_PATHS)) {
      const path = pathFor(format);
      const kinds = path.map((s) => s.kind);
      expect(kinds.indexOf('deliverable') === -1 || kinds.lastIndexOf('stage') < kinds.indexOf('deliverable'), format).toBe(true);
      expect(new Set(path.map((s) => s.key)).size, format).toBe(path.length);
      for (const s of path) for (const a of s.after) {
        const i = path.findIndex((x) => x.key === a);
        if (i !== -1) expect(i, `${format}: ${s.key} after ${a}`).toBeLessThan(s.position);
      }
    }
  });

  it('a film goes picture lock, sound, colour, master, then the files; a podcast has its own names', () => {
    expect(pathFor('Feature').map((s) => s.key).slice(0, 7)).toEqual(['picture-lock', 'vfx', 'sound-mix', 'music', 'colour-grade', 'titles', 'master']);
    expect(pathFor('Podcast').map((s) => s.label)).toEqual(['Lock the edit', 'Mix and level', 'Master the episode', 'Episode audio file', 'Transcript', 'Show notes', 'Cover art']);
    expect(stepLabel('Podcast', 'picture-lock')).toBe('Lock the edit');
    expect(stepLabel('Feature', 'picture-lock')).toBe('Lock the picture');
  });

  it('a format the list does not name takes the film’s path; a desk format has none', () => {
    expect(pathFor('Something new').map((s) => s.key)).toEqual(pathFor('Feature').map((s) => s.key));
    expect(pathFor(null).length).toBeGreaterThan(0);
    expect(pathFor('Copywriting')).toEqual([]);
    expect(pathFor('Notes')).toEqual([]);
    expect(pathFor('constructor').map((s) => s.key)).toEqual(pathFor('Feature').map((s) => s.key));
  });

  it('every format the suite ships has a path entry (or the film’s on purpose)', () => {
    for (const f of ['Feature', 'Short Film', 'Series', 'Limited Series', 'Web Series', 'Music Video', 'Documentary', 'Commercial', 'Podcast', 'Notes', 'Advertising', 'Copywriting', 'YouTube', 'Blog / Newsletter', 'Video Game', 'Other']) {
      expect(Object.prototype.hasOwnProperty.call(FINISH_PATHS, f), f).toBe(true);
    }
  });

  it('missing steps are the ones the project lacks, placed after what is there', () => {
    const rows = missingSteps('Podcast', [{ step_key: 'picture-lock', position: 4 }, { step_key: null, position: 9 }]);
    expect(rows.map((r) => r.step_key)).toEqual(['sound-mix', 'master', 'episode-file', 'transcript', 'show-notes', 'cover-art']);
    expect(rows[0]).toEqual({ kind: 'stage', title: 'Mix and level', department: 'sound', step_key: 'sound-mix', position: 10 });
    expect(rows.map((r) => r.position)).toEqual([10, 11, 12, 13, 14, 15]);
    expect(missingSteps('Feature', pathFor('Feature').map((s) => ({ step_key: s.key, position: s.position })))).toEqual([]);
  });
});

describe('blockers', () => {
  it('reads every code the database sends, and anything else as unknown', () => {
    expect(parseBlocker('after:picture-lock')).toMatchObject({ kind: 'after', key: 'picture-lock' });
    expect(parseBlocker('cut-locked').kind).toBe('cut-locked');
    expect(parseBlocker('notes:color:3')).toMatchObject({ kind: 'notes', department: 'color', n: 3 });
    expect(parseBlocker('spots:2')).toMatchObject({ kind: 'spots', n: 2 });
    expect(parseBlocker('cues:1')).toMatchObject({ kind: 'cues', n: 1 });
    expect(parseBlocker('vfx:4')).toMatchObject({ kind: 'vfx', n: 4 });
    expect(parseBlocker('vfx-none').kind).toBe('vfx-none');
    expect(parseBlocker('asset').kind).toBe('asset');
    expect(parseBlocker('asset-kind').kind).toBe('asset-kind');
    expect(blockerText(parseBlocker('asset-kind'))).toMatch(/has to be a video/);
    expect(blockerPlace(parseBlocker('asset-kind'))).toBeNull();
    for (const bad of ['after:nope', 'notes:sound:0', 'spots:x', 'whatever', '']) expect(parseBlocker(bad).kind, bad).toBe('unknown');
  });

  it('says what to do, in the format’s words, and where', () => {
    expect(blockerText(parseBlocker('after:picture-lock'), { format: 'Podcast' })).toBe('Waits on Lock the edit');
    expect(blockerText(parseBlocker('notes:color:1'))).toBe('1 colour note still open on the cuts');
    expect(blockerText(parseBlocker('notes:sound:3'))).toBe('3 sound notes still open on the cuts');
    expect(blockerText(parseBlocker('spots:2'))).toBe('2 spotting items not approved yet');
    expect(blockerText(parseBlocker('asset'), { step: 'sound-mix' })).toBe('Attach the mix');
    expect(blockerText(parseBlocker('vfx-none'))).toMatch(/owner can remove this step/);
    expect(blockerPlace(parseBlocker('spots:2'))).toEqual({ kind: 'studio', tab: 'post', view: 'spotting' });
    expect(blockerPlace(parseBlocker('cues:2'))).toEqual({ kind: 'studio', tab: 'post', view: 'cues' });
    expect(blockerPlace(parseBlocker('vfx:2'))).toEqual({ kind: 'studio', tab: 'post', view: 'vfx' });
    expect(blockerPlace(parseBlocker('cut-locked'))).toEqual({ kind: 'studio', tab: 'post', section: 'review' });
    expect(blockerPlace(parseBlocker('after:master'))).toEqual(PIPELINE);
    expect(blockerPlace(parseBlocker('asset'))).toBeNull();
  });

  it('turns the database’s refusal into a sentence and leaves other errors alone', () => {
    expect(refusalText({ message: 'This step is not finished yet', details: 'cut-locked notes:sound:2 asset' }, { step: 'sound-mix' }))
      .toBe('Not yet: Lock a cut first: the owner locks it on Cut review; 2 sound notes still open on the cuts; Attach the mix.');
    expect(refusalText({ message: 'This step is not finished yet', details: null })).toBe('Not yet: this step is not finished.');
    expect(refusalText({ message: 'permission denied' })).toBeNull();
    expect(refusalText(null)).toBeNull();
  });

  it('the pipeline is a place links can open on', () => {
    expect(placeHref(PIPELINE, 'p1')).toBe('/studio?tab=post&section=pipeline&project=p1');
  });
});

describe('the project’s steps', () => {
  it('reads project_progress().finish tolerantly', () => {
    expect(toFinishSignals(null)).toEqual([]);
    expect(toFinishSignals([{ id: 'a', key: 'master', kind: 'stage', status: 'todo', blockers: ['asset', 7] }, { id: 'b', key: 'bogus', kind: 'stage' }, 'x', { key: 'master' }]))
      .toEqual([{ id: 'a', key: 'master', kind: 'stage', status: 'todo', assigned_to: null, blockers: ['asset'] }]);
    const s = toSignals({ finish: [{ id: 'a', key: 'trailer', kind: 'deliverable', status: 'done', blockers: [] }] });
    expect(s?.finish).toHaveLength(1);
    expect(toSignals({})?.finish).toEqual([]);
  });

  it('orders them on the path and gives each a state', () => {
    const steps = finishSteps(signals([
      sig('trailer', 'todo', ['asset']),
      sig('master', 'todo', ['after:sound-mix', 'asset']),
      sig('sound-mix', 'in_progress', ['spots:2', 'asset']),
      sig('picture-lock', 'done'),
      sig('colour-grade', 'todo'),
      sig('titles', 'done', ['cut-locked']),
    ]));
    expect(steps.map((s) => [s.key, s.state])).toEqual([
      ['picture-lock', 'done'], ['sound-mix', 'needs'], ['colour-grade', 'ready'], ['titles', 'lapsed'], ['master', 'waiting'], ['trailer', 'needs'],
    ]);
    expect(steps.find((s) => s.key === 'sound-mix')!.blockers.map((b) => b.text)).toEqual(['2 spotting items not approved yet', 'Attach the mix']);
    expect(tally(steps)).toEqual({ done: 1, total: 6 });
    expect(finishSteps(null)).toEqual([]);
  });

  it('the next step is the first one not done that is not waiting on another', () => {
    const steps = finishSteps(signals([sig('picture-lock', 'done'), sig('master', 'todo', ['after:sound-mix']), sig('sound-mix', 'todo', ['asset'])]));
    expect(nextStep(steps)?.key).toBe('sound-mix');
    expect(nextStep(steps, 'deliverable')).toBeNull();
    const allWaiting = finishSteps(signals([sig('master', 'todo', ['after:sound-mix'])]));
    expect(nextStep(allWaiting)?.key).toBe('master');
  });

  it('a step is mine by craft or by assignment; the owner’s part is everything', () => {
    const [mix] = finishSteps(signals([sig('sound-mix', 'todo', [], { assigned_to: 'u-9' })]));
    expect(isMine(mix, { craft: 'Re-recording mixer' })).toBe(true);
    expect(isMine(mix, { craft: 'Colorist' })).toBe(false);
    expect(isMine(mix, { craft: 'Colorist', userId: 'u-9' })).toBe(true);
    expect(isMine(mix, { isOwner: true })).toBe(true);
    expect(isMine(mix, {})).toBe(false);
  });
});

describe('the path in the phase engine', () => {
  it('the pipeline milestone names the next step and what it waits on, and goes to the path', () => {
    const s = signals([sig('picture-lock', 'done'), sig('sound-mix', 'todo', ['notes:sound:1', 'asset'])], { status: 'post-production', stages: 2, stages_done: 1 });
    const pipeline = computeProgress(s).phases.flatMap((p) => p.milestones).find((m) => m.id === 'pipeline')!;
    expect(pipeline.detail).toBe('Next: Sound edit and mix. 1 sound note still open on the cuts');
    expect(pipeline.place).toEqual(PIPELINE);
    const ready = computeProgress(signals([sig('sound-mix', 'todo')], { stages: 1 })).phases.flatMap((p) => p.milestones).find((m) => m.id === 'pipeline')!;
    expect(ready.detail).toBe('Next: Sound edit and mix, ready to tick');
    const none = computeProgress(signals([])).phases.flatMap((p) => p.milestones).find((m) => m.id === 'deliverables')!;
    expect(none.detail).toBeUndefined();
  });

  it('badges are earned from the same data, and only the format’s own are listed', () => {
    const s = signals([sig('picture-lock', 'done'), sig('sound-mix', 'done', ['asset']), sig('master', 'todo', ['asset'])], {
      status: 'post-production', logline: true, scripts: 1, characters: 1, beats: 3, media: 5, scenes: 2, scenes_wrapped: 2,
    });
    const progress = computeProgress(s);
    const badges = pathBadges(progress, finishSteps(s), 'Feature');
    const earned = (id: string) => badges.find((b) => b.id === id)?.earned;
    expect(earned('story')).toBe(true);
    expect(earned('wrapped')).toBe(true);
    expect(earned('locked')).toBe(true);
    expect(earned('mixed')).toBe(false); // ticked, but the mix is gone: a lapsed step earns nothing
    expect(earned('mastered')).toBe(false);
    expect(earned('ready-to-shoot')).toBe(false);

    // A podcast has no grade; a music video has no mix.
    const podcast = computeProgress({ ...s, project_type: 'Podcast', format: { phase_labels: {}, skip_phases: ['pre-production'], skip_milestones: [] } });
    expect(pathBadges(podcast, [], 'Podcast').some((b) => b.id === 'graded')).toBe(false);
    expect(pathBadges(progress, [], 'Music Video').some((b) => b.id === 'mixed')).toBe(false);
    // A festival the brief does not aim at, and a link opened for crew before delivery, put nothing out in the world.
    const early = computeProgress({ ...EMPTY_SIGNALS, status: 'pre-production', visibility: 'link', answers: { goal: ['online'] } });
    expect(pathBadges(early, [], 'Feature').find((b) => b.id === 'out')?.earned).toBe(false);
    const released = computeProgress({ ...EMPTY_SIGNALS, status: 'completed', visibility: 'public', answers: { goal: ['online'] } });
    expect(pathBadges(released, [], 'Feature').find((b) => b.id === 'out')?.earned).toBe(true);
    // Without the path set up, the locked cut alone earns the picture lock.
    const locked = computeProgress({ ...EMPTY_SIGNALS, cuts_locked: 1 });
    expect(pathBadges(locked, [], 'Feature').find((b) => b.id === 'locked')?.earned).toBe(true);
    // A notes project has no path and no badges.
    expect(pathBadges(computeProgress({ ...EMPTY_SIGNALS, format: { phase_labels: {}, skip_phases: [], skip_milestones: [], phased: false } }), [], 'Notes')).toEqual([]);
  });
});

describe('lookalikes', () => {
  it('names the hand-typed items a set-up would duplicate, ignoring case and spacing, and never a keyed step', () => {
    const existing = [
      { step_key: null, title: 'sound  mix' },
      { step_key: null, title: 'Colour grade ' },
      { step_key: null, title: 'Festival run' },
      { step_key: 'master', title: 'Master' },
    ];
    const adding = [{ title: 'Sound mix' }, { title: 'Colour grade' }, { title: 'Master' }];
    expect(lookalikes('feature', existing, adding)).toEqual(['sound  mix', 'Colour grade ']);
    expect(lookalikes('feature', [], adding)).toEqual([]);
  });
});

describe('adding steps', () => {
  it('is open for a first set-up, and the owner’s once the path has steps', () => {
    expect(canAddSteps([{ step_key: null }], false, false)).toBe(true);
    expect(canAddSteps([{ step_key: null }], false, true)).toBe(false);
    expect(canAddSteps([], false, null)).toBe(false);
    expect(canAddSteps([{ step_key: 'music' }], false, false)).toBe(false);
    expect(canAddSteps([{ step_key: 'music' }], true, true)).toBe(true);
  });
});

describe('setting the path up and attaching to it', () => {
  it('a second person racing the first is told the path is there, not shown a database message', () => {
    expect(setUpFailure(Object.assign(new Error('That already exists.'), { code: '23505' }))).toMatchObject({ kind: 'info', alreadyThere: true });
    expect(setUpFailure(new Error('No connection'))).toEqual({ text: 'No connection', kind: 'error', alreadyThere: false });
  });
  it('says when only the first of several picked files was attached', () => {
    expect(oneFileNote(1)).toBeNull();
    expect(oneFileNote(3)).toContain('first of the 3');
  });
});
