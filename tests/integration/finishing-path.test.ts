import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// BACKLOG 3.52 (owner 2026-11-22): the finishing path. A post item with a step key is done only when the suite's records say so (a
// locked cut, its notes resolved, the spotting approved, the steps before it done, its file attached); the database refuses Done
// otherwise, stamps who and when, and project_progress counts it only while the proof holds. Sam owns, Jordan is confirmed crew,
// Riley is an outsider.
let cast: Cast;
let projectId: string;
let cutId: string;
const ids: Record<string, string> = {};
const progress = async () => ((await cast.sam.client.rpc('project_progress', { p_project: projectId })).data ?? {}) as Record<string, any>;
const items = (c: any) => c.from('post_items');
const step = (key: string) => (progress().then((p) => (p.finish as any[]).find((f) => f.key === key)));

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Finishing path'));
  const rows = [
    { kind: 'stage', title: 'Lock the picture', department: 'edit', step_key: 'picture-lock', position: 0 },
    { kind: 'stage', title: 'Sound edit and mix', department: 'sound', step_key: 'sound-mix', position: 1 },
    { kind: 'stage', title: 'Colour grade', department: 'color', step_key: 'colour-grade', position: 2 },
    { kind: 'stage', title: 'Master the film', department: 'edit', step_key: 'master', position: 3 },
    { kind: 'deliverable', title: 'Picture master (ProRes)', department: 'edit', step_key: 'picture-master', position: 4 },
  ].map((r) => ({ ...r, project_id: projectId }));
  const ins = await items(cast.sam.client).insert(rows).select('id, step_key');
  if (ins.error) throw ins.error;
  for (const r of ins.data) ids[r.step_key] = r.id;
  const cut = await cast.sam.client.from('post_cuts').insert({ project_id: projectId, title: 'Fine cut', url: 'https://example.com/fine' }).select('id').single();
  if (cut.error) throw cut.error;
  cutId = cut.data.id;
});
afterAll(async () => { await destroyCast(cast); });

describe('a step is done only when the work is real', () => {
  it('picture lock waits for the edit notes and a locked cut', async () => {
    const note = await cast.jordan.client.from('post_notes').insert({ project_id: projectId, cut_id: cutId, at_seconds: 12, department: 'edit', body: 'Trim the door' }).select('id').single();
    expect(note.error).toBeNull();
    const refused = await items(cast.sam.client).update({ status: 'done' }).eq('id', ids['picture-lock']);
    expect(refused.error?.message).toContain('not finished yet');
    expect(refused.error?.details).toContain('cut-locked');
    expect(refused.error?.details).toContain('notes:edit:1');
    expect((await step('picture-lock')).blockers).toEqual(['cut-locked', 'notes:edit:1']);

    await cast.jordan.client.from('post_notes').update({ resolved_at: new Date().toISOString(), resolved_by: cast.jordan.id }).eq('id', note.data!.id);
    expect((await cast.sam.client.from('post_cuts').update({ locked_at: new Date().toISOString() }).eq('id', cutId)).error).toBeNull();
    expect((await step('picture-lock')).blockers).toEqual([]);
  });

  it('crew can tick a ready step; the database stamps who and when, whatever the client sends', async () => {
    const up = await items(cast.jordan.client).update({ status: 'done', done_by: cast.riley.id, done_at: '2000-01-01T00:00:00Z' }).eq('id', ids['picture-lock']).select('done_by, done_at').single();
    expect(up.error).toBeNull();
    expect(up.data.done_by).toBe(cast.jordan.id);
    expect(new Date(up.data.done_at).getFullYear()).toBeGreaterThanOrEqual(2026);
    // A later edit of a done step keeps its stamp.
    const again = await items(cast.sam.client).update({ due_date: '2027-01-10', done_by: cast.sam.id }).eq('id', ids['picture-lock']).select('done_by, done_at').single();
    expect(again.data.done_by).toBe(cast.jordan.id);
    expect(again.data.done_at).toBe(up.data.done_at);
    const p = await progress();
    expect(p.stages_done).toBe(1);
  });

  it('the mix waits for the spotting list and its file', async () => {
    const spot = await cast.sam.client.from('production_records').insert({ project_id: projectId, kind: 'spotting', item_id: 'sp1', data: { scene: '1', tc: '00:01', kind: 'foley', note: 'Steps', source: '', status: 'to spot' } }).select('id').single();
    expect(spot.error).toBeNull();
    const refused = await items(cast.jordan.client).update({ status: 'done' }).eq('id', ids['sound-mix']);
    expect(refused.error?.details).toBe('spots:1 asset');
    await cast.sam.client.from('production_records').update({ data: { scene: '1', tc: '00:01', kind: 'foley', note: 'Steps', source: '', status: 'approved' } }).eq('id', spot.data!.id);
    expect((await items(cast.jordan.client).update({ asset_url: 'http://insecure.example.com/mix.wav' }).eq('id', ids['sound-mix'])).error).not.toBeNull();
    expect((await items(cast.jordan.client).update({ asset_url: 'https://example.com/mix.wav' }).eq('id', ids['sound-mix'])).error).toBeNull();
    expect((await items(cast.jordan.client).update({ status: 'done' }).eq('id', ids['sound-mix'])).error).toBeNull();
  });

  it('a done step keeps its file: taking it away is refused until the step is reopened', async () => {
    const refused = await items(cast.jordan.client).update({ asset_url: null }).eq('id', ids['sound-mix']);
    expect(refused.error?.details).toBe('asset');
    expect((await items(cast.jordan.client).update({ status: 'review' }).eq('id', ids['sound-mix']).select('done_at, done_by').single()).data).toEqual({ done_at: null, done_by: null });
    expect((await items(cast.jordan.client).update({ status: 'done' }).eq('id', ids['sound-mix'])).error).toBeNull();
  });

  it('the master waits for the steps before it; a library file counts as the file', async () => {
    const asset = await items(cast.sam.client).update({ asset_url: 'https://example.com/master.mov' }).eq('id', ids.master);
    expect(asset.error).toBeNull();
    expect((await items(cast.sam.client).update({ status: 'done' }).eq('id', ids.master)).error?.details).toBe('after:colour-grade');
    const media = await cast.sam.client.from('media').insert({ project_id: projectId, kind: 'link', title: 'Graded export', external_url: 'https://example.com/graded.mov', created_by: cast.sam.id }).select('id').single();
    expect(media.error).toBeNull();
    expect((await items(cast.sam.client).update({ asset_media_id: media.data!.id, status: 'done' }).eq('id', ids['colour-grade'])).error).toBeNull();
    expect((await items(cast.sam.client).update({ status: 'done' }).eq('id', ids.master)).error).toBeNull();
    expect((await progress()).stages_done).toBe(4);
  });

  it('a deliverable is done only with its file, after the step it follows', async () => {
    expect((await items(cast.sam.client).update({ status: 'done' }).eq('id', ids['picture-master'])).error?.details).toBe('asset');
    // A library file that is not a video cannot be the picture master; a link (its type is unknown) and a video can.
    const stillId = crypto.randomUUID();
    const filmId = crypto.randomUUID();
    const still = await cast.sam.client.from('media').insert({ id: stillId, project_id: projectId, kind: 'image', title: 'Poster', storage_path: `${projectId}/${stillId}/poster.png`, mime_type: 'image/png', created_by: cast.sam.id }).select('id').single();
    expect(still.error).toBeNull();
    expect((await items(cast.sam.client).update({ asset_media_id: still.data!.id, status: 'done' }).eq('id', ids['picture-master'])).error?.details).toBe('asset-kind');
    const film = await cast.sam.client.from('media').insert({ id: filmId, project_id: projectId, kind: 'video', title: 'Master', storage_path: `${projectId}/${filmId}/master.mov`, mime_type: 'video/quicktime', created_by: cast.sam.id }).select('id').single();
    expect(film.error).toBeNull();
    expect((await items(cast.sam.client).update({ asset_media_id: film.data!.id, status: 'done' }).eq('id', ids['picture-master'])).error).toBeNull();
    expect((await items(cast.sam.client).update({ status: 'review' }).eq('id', ids['picture-master'])).error).toBeNull();
    expect((await items(cast.sam.client).update({ asset_url: 'https://example.com/prores.mov', status: 'done' }).eq('id', ids['picture-master'])).error).toBeNull();
    const p = await progress();
    expect([p.deliverables, p.deliverables_done]).toEqual([1, 1]);
  });

  it('when the proof goes, the step stops counting (and says why)', async () => {
    // The owner unlocks the cut: none of the four stages has a locked picture under it any more.
    await cast.sam.client.from('post_cuts').update({ locked_at: null }).eq('id', cutId);
    let p = await progress();
    expect(p.stages_done).toBe(0);
    expect(p.stages).toBe(4);
    expect((p.finish as any[]).find((f) => f.key === 'picture-lock')).toMatchObject({ status: 'done', blockers: ['cut-locked'] });
    await cast.sam.client.from('post_cuts').update({ locked_at: new Date().toISOString() }).eq('id', cutId);
    expect((await progress()).stages_done).toBe(4);
    // Deleting the library file of a done step is allowed (the step is the file's, not the other way round); the grade then lapses.
    const colour = (await items(cast.sam.client).select('asset_media_id').eq('id', ids['colour-grade']).single()).data!;
    expect((await cast.sam.client.from('media').delete().eq('id', colour.asset_media_id)).error).toBeNull();
    p = await progress();
    // The grade lapsed, and the master follows it: a step stops counting when a step before it has lost its proof (3.52 b).
    expect(p.stages_done).toBe(2);
    expect((p.finish as any[]).find((f) => f.key === 'colour-grade').blockers).toEqual(['asset']);
    expect((p.finish as any[]).find((f) => f.key === 'master').blockers).toEqual(['after:colour-grade']);
    expect((p.finish as any[]).find((f) => f.key === 'picture-master').blockers).toEqual(['after:master']);
    expect(p.deliverables_done).toBe(0);
  });
});

describe('the shape of the path', () => {
  it('a step keeps its key and kind; an item typed by hand cannot become a step; a key must fit its kind', async () => {
    expect((await items(cast.sam.client).update({ step_key: 'trailer' }).eq('id', ids['picture-master'])).error).not.toBeNull();
    expect((await items(cast.sam.client).update({ kind: 'deliverable' }).eq('id', ids.master)).error).not.toBeNull();
    const own = await items(cast.sam.client).insert({ project_id: projectId, kind: 'stage', title: 'Archive clearance' }).select('id').single();
    expect(own.error).toBeNull();
    expect((await items(cast.sam.client).update({ step_key: 'titles' }).eq('id', own.data!.id)).error).not.toBeNull();
    expect((await items(cast.sam.client).insert({ project_id: projectId, kind: 'deliverable', title: 'Wrong', step_key: 'master' })).error).not.toBeNull();
    expect((await items(cast.sam.client).insert({ project_id: projectId, kind: 'stage', title: 'Twice', step_key: 'master' })).error).not.toBeNull();
    // An item typed by hand is ticked by hand, as before.
    expect((await items(cast.jordan.client).update({ status: 'done' }).eq('id', own.data!.id)).error).toBeNull();
  });

  it('a step cannot be added already done unless it is ready', async () => {
    const early = await items(cast.sam.client).insert({ project_id: projectId, kind: 'stage', title: 'Titles', step_key: 'titles', status: 'done' });
    // Titles follow the picture lock (done) and need a locked cut (locked) and no open titles notes (none): it may start done.
    expect(early.error).toBeNull();
    const vfx = await items(cast.sam.client).insert({ project_id: projectId, kind: 'stage', title: 'VFX', step_key: 'vfx', status: 'done' });
    expect(vfx.error?.details).toBe('vfx-none');
  });
});

describe('hand-typed lookalikes stop counting once the path is set up (3.52 a)', () => {
  it('counts only keyed steps when any step is keyed', async () => {
    const before = await progress();
    // The shape test above added one hand-typed stage ("Archive clearance"): it is not in the stage count of a keyed path.
    const typed = await items(cast.sam.client).select('id').eq('project_id', projectId).eq('kind', 'stage').is('step_key', null);
    expect((typed.data ?? []).length).toBeGreaterThan(0);
    const keyedStages = await items(cast.sam.client).select('id').eq('project_id', projectId).eq('kind', 'stage').not('step_key', 'is', null);
    expect(before.stages).toBe((keyedStages.data ?? []).length);
  });

  it('a project with no keyed step counts its hand-typed items as before', async () => {
    const solo = await createCrewedProject(cast, 'Typed by hand');
    const added = await items(cast.sam.client).insert([
      { project_id: solo.projectId, kind: 'stage', title: 'Rough assembly', status: 'done' },
      { project_id: solo.projectId, kind: 'deliverable', title: 'Poster', status: 'todo' },
    ]);
    expect(added.error).toBeNull();
    const p = ((await cast.sam.client.rpc('project_progress', { p_project: solo.projectId })).data ?? {}) as Record<string, any>;
    expect([p.stages, p.stages_done, p.deliverables, p.deliverables_done]).toEqual([1, 1, 1, 0]);
  });
});

describe('removing a step is the owner’s call', () => {
  it('crew and outsiders cannot remove a path step, or move it away; crew still remove items typed by hand', async () => {
    const left = async () => (await items(cast.sam.client).select('id').eq('id', ids['sound-mix'])).data;
    expect((await items(cast.jordan.client).delete().eq('id', ids['sound-mix']).select('id')).data).toEqual([]);
    await items(cast.riley.client).delete().eq('id', ids['sound-mix']);
    expect(await left()).toHaveLength(1);
    const mine = await cast.jordan.client.from('projects').insert({ title: 'Elsewhere', creator_id: cast.jordan.id }).select('id').single();
    expect(mine.error).toBeNull();
    expect((await items(cast.jordan.client).update({ project_id: mine.data!.id }).eq('id', ids['sound-mix'])).error?.message).toContain('keeps its place');
    expect(await left()).toHaveLength(1);
    const own = await items(cast.jordan.client).insert({ project_id: projectId, kind: 'stage', title: 'Back up the drives' }).select('id').single();
    expect((await items(cast.jordan.client).delete().eq('id', own.data!.id).select('id')).data).toHaveLength(1);
  });

  it('the owner removes a path step, and deleting a project still takes its steps with it', async () => {
    const added = await items(cast.sam.client).insert({ project_id: projectId, kind: 'deliverable', title: 'Trailer', step_key: 'trailer' }).select('id').single();
    expect(added.error).toBeNull();
    expect((await items(cast.sam.client).delete().eq('id', added.data!.id).select('id')).data).toHaveLength(1);
    const temp = await cast.sam.client.from('projects').insert({ title: 'Short-lived', creator_id: cast.sam.id }).select('id').single();
    expect((await items(cast.sam.client).insert({ project_id: temp.data!.id, kind: 'stage', title: 'Lock', step_key: 'picture-lock' })).error).toBeNull();
    expect((await cast.sam.client.from('projects').delete().eq('id', temp.data!.id)).error).toBeNull();
  });
});

describe('adding steps back is the owner’s call', () => {
  it('crew set a path up the first time; afterwards only the owner adds a keyed step', async () => {
    const { projectId: fresh } = await createCrewedProject(cast, 'First set-up');
    const rows = [
      { project_id: fresh, kind: 'stage', title: 'Lock', step_key: 'picture-lock' },
      { project_id: fresh, kind: 'stage', title: 'Music', step_key: 'music' },
    ];
    expect((await items(cast.jordan.client).insert(rows).select('id')).data).toHaveLength(2);
    const again = { project_id: fresh, kind: 'stage', title: 'VFX', step_key: 'vfx' };
    expect((await items(cast.jordan.client).insert(again)).error?.message).toContain('Only the project owner');
    expect((await items(cast.jordan.client).insert({ project_id: fresh, kind: 'stage', title: 'Own item' })).error).toBeNull();
    expect((await items(cast.sam.client).insert(again)).error).toBeNull();
  });
});

describe('outsiders', () => {
  it('after every step is removed, only the owner sets the path up again, and nobody can erase that it was set up', async () => {
    const { projectId: p } = await createCrewedProject(cast, 'Emptied path');
    const first = [{ project_id: p, kind: 'stage', title: 'Colour grade', department: 'color', step_key: 'colour-grade', position: 0 }];
    expect((await cast.jordan.client.from('post_paths').select('project_id').eq('project_id', p)).data).toEqual([]);
    // No row yet, so only the missing grant can refuse this.
    expect((await cast.sam.client.from('post_paths').insert({ project_id: p })).error?.code).toBe('42501');
    expect((await items(cast.jordan.client).insert(first)).error).toBeNull();
    expect((await items(cast.sam.client).delete().eq('project_id', p)).error).toBeNull();
    expect((await items(cast.jordan.client).insert(first)).error?.message).toMatch(/Only the project owner/);
    expect((await cast.jordan.client.from('post_paths').delete().eq('project_id', p)).error).not.toBeNull();
    expect((await cast.jordan.client.from('post_paths').select('project_id').eq('project_id', p)).data).toHaveLength(1);
    expect((await cast.riley.client.from('post_paths').select('project_id').eq('project_id', p)).data).toEqual([]);
    expect((await anonClient().from('post_paths').select('project_id')).error).not.toBeNull();
    expect((await items(cast.sam.client).insert(first)).error).toBeNull();
    expect((await cast.sam.client.from('projects').delete().eq('id', p)).error).toBeNull();
  });

  it('Riley sees no step, adds none and ticks none; anonymous callers cannot ask what a step needs', async () => {
    expect((await items(cast.riley.client).select('id').eq('project_id', projectId)).data).toEqual([]);
    expect((await items(cast.riley.client).insert({ project_id: projectId, kind: 'stage', title: 'Mine', step_key: 'music' })).error).not.toBeNull();
    await items(cast.riley.client).update({ status: 'todo' }).eq('id', ids.master);
    expect((await items(cast.sam.client).select('status').eq('id', ids.master).single()).data!.status).toBe('done');
    expect((await cast.riley.client.rpc('project_progress', { p_project: projectId })).data).toBeNull();
    expect((await anonClient().rpc('post_step_blockers', { p_project: projectId, p_key: 'master', p_kind: 'stage', p_has_asset: false })).error).not.toBeNull();
  });
});
