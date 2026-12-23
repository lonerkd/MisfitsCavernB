import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { createCast, createPersona, destroyCast, adminClient, anonClient, type Cast, type Persona } from './support/personas';
import { createCrewedProject, setVisibility, tinyPng } from './support/project';

// An admin hides a reported media item or portfolio piece (BACKLOG 3.14).
// Sam owns the project; Jordan is crew and added the media item and owns the piece; Morgan is other crew;
// Riley is the outsider and the reporter; Casey is the platform admin.
let cast: Cast;
let casey: Persona;
let morgan: Persona;
let projectId = '';
let shareToken = '';
let mediaId = '';
let path = '';
let pieceId = '';
let pieceToken = '';
const reports = { media: '', portfolio: '' };

beforeAll(async () => {
  cast = await createCast();
  casey = await createPersona('casey');
  morgan = await createPersona('morgan');
  const db = adminClient();
  await db.from('profiles').update({ is_admin: true }).eq('id', casey.id);
  const made = await createCrewedProject(cast, `hide-items-${Date.now()}`);
  projectId = made.projectId;
  shareToken = made.shareToken as string;
  await setVisibility(cast, projectId, 'public');
  const crew = await cast.sam.client.from('project_crew').insert({ project_id: projectId, user_id: morgan.id, craft: 'Editor', status: 'confirmed' });
  if (crew.error) throw crew.error;

  mediaId = randomUUID();
  path = `${projectId}/${mediaId}/ref.png`;
  const up = await db.storage.from('project-media').upload(path, tinyPng(), { contentType: 'image/png' });
  if (up.error) throw up.error;
  const item = await db.from('media').insert({ id: mediaId, project_id: projectId, kind: 'image', title: 'Ref still', storage_path: path, mime_type: 'image/png', shared: true, created_by: cast.jordan.id });
  if (item.error) throw item.error;

  await db.from('profiles').update({ portfolio_page: 'public' }).eq('id', cast.jordan.id);
  const piece = await db.from('portfolio_projects').insert({ user_id: cast.jordan.id, title: 'Night Shift', visibility: 'public' }).select('id, share_token').single();
  if (piece.error) throw piece.error;
  pieceId = piece.data.id;
  pieceToken = piece.data.share_token as string;
});
afterAll(async () => {
  const db = adminClient();
  const ids = Object.values(reports).filter(Boolean);
  await db.from('audit_logs').delete().in('resource_id', [...ids, mediaId, pieceId]);
  await db.from('reports').delete().in('id', ids);
  await db.storage.from('project-media').remove([path]);
  await db.from('projects').delete().eq('id', projectId);
  await db.from('portfolio_projects').delete().eq('id', pieceId);
  await db.from('profiles').update({ is_admin: false }).eq('id', casey.id);
  await destroyCast({ ...cast, casey, morgan });
});

const seesMedia = async (c: Persona['client']) => ((await c.from('media').select('id, hidden_reason').eq('id', mediaId)).data ?? []);
const lookbookIds = async () => ((await anonClient().rpc('get_shared_lookbook', { p_token: shareToken })).data as { media: { id: string }[] } | null)?.media.map((m) => m.id) ?? [];

describe('a hidden media item', () => {
  it('is shared and readable by the project before a report', async () => {
    for (const c of [cast.sam.client, cast.jordan.client, morgan.client]) expect(await seesMedia(c)).toHaveLength(1);
    expect(await seesMedia(cast.riley.client)).toHaveLength(0);
    expect(await lookbookIds()).toContain(mediaId);
    expect((await anonClient().rpc('get_published_media', { p_media_id: mediaId })).data).toHaveLength(1);
    expect((await morgan.client.storage.from('project-media').download(path)).error).toBeNull();
    const rep = await cast.riley.client.from('reports').insert({ kind: 'media', target_id: mediaId, reason: 'Not ours' }).select('id').single();
    expect(rep.error).toBeNull();
    reports.media = rep.data!.id;
  });

  it('only an admin can hide it: the owner, the author and crew cannot, even by update', async () => {
    for (const p of [cast.sam, cast.jordan, morgan]) {
      expect((await p.client.rpc('admin_hide_content', { p_kind: 'media', p_target: mediaId, p_hidden: true, p_reason: 'x' })).error).not.toBeNull();
      expect((await p.client.rpc('admin_moderate_report', { p_report: reports.media, p_action: 'hide', p_reason: 'x' })).error).not.toBeNull();
      await p.client.from('media').update({ hidden_at: new Date().toISOString() }).eq('id', mediaId);
    }
    expect((await adminClient().from('media').select('hidden_at').eq('id', mediaId).single()).data?.hidden_at).toBeNull();
  });

  it('comes down for the crew, the share link and the file; the author and the owner keep it, with the reason', async () => {
    expect((await casey.client.rpc('admin_moderate_report', { p_report: reports.media, p_action: 'hide', p_reason: 'Stolen frame' })).error).toBeNull();
    expect((await casey.client.rpc('admin_report_target', { p_report: reports.media })).data?.[0]).toMatchObject({ author_id: cast.jordan.id, hidden: true });
    expect(await seesMedia(morgan.client)).toHaveLength(0);
    expect(await seesMedia(cast.riley.client)).toHaveLength(0);
    for (const c of [cast.sam.client, cast.jordan.client]) expect((await seesMedia(c))[0]?.hidden_reason).toBe('Stolen frame');
    // Its film-graph entity (whose label is the title) goes with it, and crew cannot edit the hidden row (20261212000100).
    const entity = async (c: Persona['client']) => ((await c.from('entities').select('id, label').eq('id', mediaId)).data ?? []);
    expect(await entity(morgan.client)).toHaveLength(0);
    expect(await entity(cast.riley.client)).toHaveLength(0);
    for (const c of [cast.sam.client, cast.jordan.client]) expect(await entity(c)).toHaveLength(1);
    expect((await morgan.client.from('media').update({ title: 'Renamed by crew' }).eq('id', mediaId).select('id')).data ?? []).toEqual([]);
    expect((await adminClient().from('media').select('title').eq('id', mediaId).single()).data?.title).toBe('Ref still');
    expect((await cast.jordan.client.from('media').update({ title: 'Ref still' }).eq('id', mediaId).select('id')).data).toHaveLength(1);
    expect(await lookbookIds()).not.toContain(mediaId);
    expect((await anonClient().rpc('get_published_media', { p_media_id: mediaId })).data).toHaveLength(0);
    expect((await morgan.client.storage.from('project-media').download(path)).error).not.toBeNull();
    expect((await cast.sam.client.storage.from('project-media').download(path)).error).toBeNull();
    expect((await adminClient().from('media').select('shared').eq('id', mediaId).single()).data?.shared).toBe(false);
    const queue = await casey.client.rpc('admin_reported_item', { p_report: reports.media });
    expect(queue.data?.[0].title).toBe('Ref still');
  });

  it('cannot be shared or restored by its owner or author', async () => {
    for (const p of [cast.sam, cast.jordan]) {
      expect((await p.client.from('media').update({ shared: true }).eq('id', mediaId)).error).not.toBeNull();
      expect((await p.client.from('media').update({ hidden_at: null, hidden_reason: null }).eq('id', mediaId)).error).not.toBeNull();
    }
  });

  it('comes back for the crew when an admin restores it (and stays off the share link)', async () => {
    expect((await casey.client.rpc('admin_hide_content', { p_kind: 'media', p_target: mediaId, p_hidden: false })).error).toBeNull();
    expect(await seesMedia(morgan.client)).toHaveLength(1);
    expect((await morgan.client.storage.from('project-media').download(path)).error).toBeNull();
    expect(await lookbookIds()).not.toContain(mediaId);
  });
});

describe('a hidden portfolio piece', () => {
  const pieceRows = async (c: Persona['client']) => ((await c.from('portfolio_projects').select('id, hidden_reason').eq('id', pieceId)).data ?? []);
  const pagePieces = async () => ((await anonClient().rpc('get_portfolio_page', { p_handle: cast.jordan.username })).data as { pieces: unknown[] } | null)?.pieces.length ?? 0;

  it('is public before a report', async () => {
    expect(await pieceRows(anonClient())).toHaveLength(1);
    expect((await anonClient().rpc('get_shared_portfolio', { p_token: pieceToken })).data).not.toBeNull();
    expect(await pagePieces()).toBe(1);
    const rep = await cast.riley.client.from('reports').insert({ kind: 'portfolio', target_id: pieceId, reason: 'Not theirs' }).select('id').single();
    expect(rep.error).toBeNull();
    reports.portfolio = rep.data!.id;
  });

  it('only an admin can hide it', async () => {
    for (const p of [cast.jordan, cast.sam, cast.riley]) {
      expect((await p.client.rpc('admin_hide_content', { p_kind: 'portfolio', p_target: pieceId, p_hidden: true, p_reason: 'x' })).error).not.toBeNull();
    }
    expect((await cast.jordan.client.from('portfolio_projects').update({ hidden_at: new Date().toISOString() }).eq('id', pieceId)).error).not.toBeNull();
  });

  it('leaves every public reader; its owner still sees it with the reason', async () => {
    expect((await casey.client.rpc('admin_moderate_report', { p_report: reports.portfolio, p_action: 'hide', p_reason: 'Stolen work' })).error).toBeNull();
    expect((await casey.client.rpc('admin_report_target', { p_report: reports.portfolio })).data?.[0]).toMatchObject({ hidden: true });
    for (const c of [anonClient(), cast.riley.client, cast.sam.client, casey.client]) expect(await pieceRows(c)).toHaveLength(0);
    expect((await pieceRows(cast.jordan.client))[0]?.hidden_reason).toBe('Stolen work');
    expect((await anonClient().rpc('get_shared_portfolio', { p_token: pieceToken })).data).toBeNull();
    expect(await pagePieces()).toBe(0);
    const recent = await anonClient().rpc('get_recent_work', { p_limit: 24 });
    expect((recent.data ?? []).some((w) => w.title === 'Night Shift')).toBe(false);
    const item = await casey.client.rpc('admin_reported_item', { p_report: reports.portfolio });
    expect(item.data?.[0]).toMatchObject({ title: 'Night Shift', share_token: null });
  });

  it('cannot be restored by its owner, and returns when an admin restores it', async () => {
    await cast.jordan.client.from('portfolio_projects').update({ hidden_at: null, hidden_reason: null }).eq('id', pieceId);
    expect(await pieceRows(anonClient())).toHaveLength(0);
    expect((await casey.client.rpc('admin_hide_content', { p_kind: 'portfolio', p_target: pieceId, p_hidden: false })).error).toBeNull();
    expect(await pieceRows(anonClient())).toHaveLength(1);
    expect((await anonClient().rpc('get_shared_portfolio', { p_token: pieceToken })).data).not.toBeNull();
    expect(await pagePieces()).toBe(1);
  });
});
