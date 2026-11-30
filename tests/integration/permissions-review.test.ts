import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { adminClient, createPersona, destroyCast, type Persona } from './support/personas';

// The code review of the permissions redesign (2026-11-30): each case below was a hole in the first build.
const admin = adminClient();
let sam: Persona, crew: Persona, riley: Persona;
let projectId: string;

const setCrew = async (craft: string | null, role = 'contributor') => {
  await admin.from('project_crew_crafts').delete().eq('project_id', projectId).eq('user_id', crew.id);
  await admin.from('crew_capability_overrides').delete().eq('project_id', projectId).eq('user_id', crew.id);
  expect((await admin.from('project_crew').upsert({ project_id: projectId, user_id: crew.id, craft, role, status: 'confirmed' }, { onConflict: 'project_id,user_id' })).error).toBeNull();
};
const rows = (r: { data: unknown[] | null }) => (r.data ?? []).length;

beforeAll(async () => {
  [sam, crew, riley] = await Promise.all(['sam', 'crew', 'riley'].map((l) => createPersona(l)));
  const p = await sam.client.from('projects').insert({ title: 'Review fixes', creator_id: sam.id, settings: { catering: { note: 'keep' } } }).select('id').single();
  expect(p.error).toBeNull();
  projectId = p.data!.id;
  await setCrew(null);
});
afterAll(async () => {
  await admin.from('projects').delete().eq('id', projectId);
  await destroyCast({ sam, crew, riley });
});

describe('project settings', () => {
  it('an outsider can neither read nor touch settings, even with an empty patch', async () => {
    const empty = await riley.client.rpc('patch_project_settings', { p_project_id: projectId, p_patch: {} });
    expect(empty.error).not.toBeNull();
    expect(empty.data ?? null).toBeNull();
    expect((await riley.client.rpc('patch_project_settings', { p_project_id: projectId, p_patch: { unlockAllTools: true } })).error).not.toBeNull();
    expect((await crew.client.rpc('patch_project_settings', { p_project_id: projectId, p_patch: {} })).error).not.toBeNull();
    const s = (await admin.from('projects').select('settings').eq('id', projectId).single()).data!.settings as Record<string, unknown>;
    expect(s).toEqual({ catering: { note: 'keep' } });
  });
});

describe('board links and boards', () => {
  let privateBoard: string;
  let openBoard: string;
  beforeAll(async () => {
    privateBoard = (await sam.client.from('mood_boards').insert({ project_id: projectId, name: 'Secret look', created_by: sam.id, access: 'private' }).select('id').single()).data!.id;
    openBoard = (await sam.client.from('mood_boards').insert({ project_id: projectId, name: 'Open look', created_by: sam.id, access: 'open' }).select('id').single()).data!.id;
  });

  it('a link publisher who cannot see a private board can neither read its link nor make one', async () => {
    await setCrew('Story editor'); // share.publish and media.write, not media.curate
    const token = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '');
    expect((await sam.client.from('mood_board_shares').insert({ project_id: projectId, board_id: privateBoard, token, created_by: sam.id })).error).toBeNull();
    expect(rows(await crew.client.from('mood_board_shares').select('token').eq('board_id', privateBoard))).toBe(0);
    await sam.client.from('mood_board_shares').delete().eq('board_id', privateBoard);
    const made = await crew.client.from('mood_board_shares').insert({ project_id: projectId, board_id: privateBoard, token, created_by: crew.id }).select('board_id');
    expect(!!made.error || rows(made) === 0).toBe(true);
  });

  it('adding a card to a board that is shared by link is publishing: media.write alone may not', async () => {
    await setCrew('Production assistant'); // media.write only
    const media = (await sam.client.from('media').insert({ project_id: projectId, kind: 'link', title: 'Ref', external_url: 'https://example.com/r', created_by: sam.id }).select('id').single()).data!.id;
    const card = { project_id: projectId, board_id: openBoard, media_id: media, x: 1, y: 1, w: 20, z: 0, created_by: crew.id };
    const token = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '');
    expect((await sam.client.from('mood_board_shares').insert({ project_id: projectId, board_id: openBoard, token, created_by: sam.id })).error).toBeNull();
    expect((await crew.client.from('mood_board_items').insert(card)).error).not.toBeNull();
    await sam.client.from('mood_board_shares').delete().eq('board_id', openBoard);
    expect((await crew.client.from('mood_board_items').insert(card)).error).toBeNull();
  });

  it('an open board stays its maker’s: no one but its maker or a curator changes its maker, project or access', async () => {
    await setCrew('Production assistant');
    expect(rows(await crew.client.from('mood_boards').update({ name: 'Open look, edited' }).eq('id', openBoard).select('id'))).toBe(1);
    const take = await crew.client.from('mood_boards').update({ created_by: crew.id }).eq('id', openBoard).select('id');
    expect(!!take.error || rows(take) === 0).toBe(true);
    const lock = await crew.client.from('mood_boards').update({ access: 'private' }).eq('id', openBoard).select('id');
    expect(!!lock.error || rows(lock) === 0).toBe(true);
    const b = (await admin.from('mood_boards').select('created_by, access').eq('id', openBoard).single()).data!;
    expect(b).toEqual({ created_by: sam.id, access: 'open' });
  });
});

describe('cuts and versions', () => {
  it('approving cuts is not editing them: a client may lock a cut but not change its title or link', async () => {
    await setCrew('Client'); // review.approve only
    const cut = (await sam.client.from('post_cuts').insert({ project_id: projectId, title: 'Assembly', url: 'https://example.com/a', created_by: sam.id }).select('id').single()).data!.id;
    const edit = await crew.client.from('post_cuts').update({ title: 'Renamed', url: 'https://evil.example/x' }).eq('id', cut).select('id');
    expect(!!edit.error || rows(edit) === 0).toBe(true);
    expect((await admin.from('post_cuts').select('title').eq('id', cut).single()).data!.title).toBe('Assembly');
    expect(rows(await crew.client.from('post_cuts').update({ locked_at: new Date().toISOString() }).eq('id', cut).select('id'))).toBe(1);
  });

  it('a client confirms a version the guest decided (review.approve), and changes nothing else on it', async () => {
    await setCrew('Client');
    const script = (await sam.client.from('scripts').insert({ title: 'Spot', content: '', project_id: projectId, created_by: sam.id, last_edited_by: sam.id }).select('id').single()).data!.id;
    const v = (await sam.client.from('item_versions').insert({ project_id: projectId, script_id: script, label: 'Round' }).select('id').single()).data!.id;
    expect((await sam.client.from('item_versions').update({ status: 'sent' }).eq('id', v)).error).toBeNull();
    await admin.from('item_versions').update({ guest_decision: 'approved', guest_decided_at: new Date().toISOString() }).eq('id', v);
    const label = await crew.client.from('item_versions').update({ label: 'Mine' }).eq('id', v).select('id');
    expect(!!label.error || rows(label) === 0).toBe(true);
    expect(rows(await crew.client.from('item_versions').update({ confirmed_at: new Date().toISOString() }).eq('id', v).select('id'))).toBe(1);
    expect((await admin.from('item_versions').select('confirmed_by').eq('id', v).single()).data!.confirmed_by).toBe(crew.id);
  });
});

describe('the scene index and scripts', () => {
  let script: string;
  let scene: string;
  beforeAll(async () => {
    script = (await sam.client.from('scripts').insert({ title: 'Feature', content: '', project_id: projectId, created_by: sam.id, last_edited_by: sam.id }).select('id').single()).data!.id;
    scene = (await sam.client.from('scenes').insert({ project_id: projectId, script_id: script, scene_number: 1, ordinal: 0, title: 'Barn', heading: 'INT. BARN - DAY' }).select('id').single()).data!.id;
  });

  it('only a writer syncs the scene index: an empty plan from the breakdown removes nothing', async () => {
    await setCrew('Script supervisor'); // breakdown.write, not script.write
    const r = await crew.client.rpc('sync_script_scenes', { p_script_id: script, p_base_ids: [scene], p_scenes: [] });
    expect(r.error?.code).toBe('42501');
    const gone = await crew.client.from('scenes').update({ removed_at: new Date().toISOString() }).eq('id', scene).select('id');
    expect(!!gone.error || rows(gone) === 0).toBe(true);
    expect((await admin.from('scenes').select('removed_at').eq('id', scene).single()).data!.removed_at).toBeNull();
    // The breakdown still tags and the schedule still places the scene.
    expect(rows(await crew.client.from('scenes').update({ note: 'Practical lamp' }).eq('id', scene).select('id'))).toBe(1);
  });

  it('a writer cannot take a project script into their own scripts', async () => {
    await setCrew('Writer');
    const move = await crew.client.from('scripts').update({ project_id: null, created_by: crew.id }).eq('id', script).select('id');
    expect(!!move.error || rows(move) === 0).toBe(true);
    expect((await admin.from('scripts').select('project_id, created_by').eq('id', script).single()).data).toEqual({ project_id: projectId, created_by: sam.id });
  });
});

describe('the phase gate', () => {
  it('whoever sets the project up passes the gate, archiving included, without curating the library', async () => {
    await setCrew('Story producer'); // project.setup, not media.curate
    await sam.client.from('media').insert({ project_id: projectId, kind: 'link', title: 'Old ref', external_url: 'https://example.com/o', created_by: sam.id });
    const r = await crew.client.rpc('advance_phase', { p_project: projectId, p_to: 'pre-production', p_default: 'archive' });
    expect(r.error).toBeNull();
  });
});
