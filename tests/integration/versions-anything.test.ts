import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';
import { versionInsert } from '@/lib/review/versions';
import { createStudioApi } from '@/lib/studio/api';

// Versions and review of anything (migration 20261219170000, BACKLOG 3.80 H). A version can now be of any thing the project keeps
// (here a track and a cut in the library) or of a board, not only a script. Sam owns the project, Jordan is confirmed crew (a
// viewer where a test needs one), Riley is outside; a guest holds only a review link.
let cast: Cast;
let projectId: string;
let otherProjectId: string;
let trackId: string;
let otherTrackId: string;
let boardId: string;
let cutId: string;
let cutPath: string;
let otherPath: string;
const admin = adminClient();

// The client types know only the generated columns; the tests talk to the API the way the app does.
const db = (c: Cast['sam']['client']) => c as any;
const save = async (c: Cast['sam']['client'], subject: Parameters<typeof versionInsert>[1], label = '') =>
  db(c).from('item_versions').insert(versionInsert(projectId, subject, label)).select('id, number, snapshot, snapshot_data, script_id, entity_id, board_id').single();
const setCrewRole = async (role: 'contributor' | 'viewer') => {
  const { error } = await admin.from('project_crew').update({ role }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
  expect(error).toBeNull();
};

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Versions of anything'));
  ({ projectId: otherProjectId } = await createCrewedProject(cast, 'Another project'));
  const item = async (pid: string, label: string, fields: Record<string, unknown>) => {
    const { data, error } = await db(cast.sam.client).from('project_items').insert({ project_id: pid, kind: 'track', label, fields }).select('id').single();
    expect(error).toBeNull();
    return data.id as string;
  };
  trackId = await item(projectId, 'Night drive', { key: 'A minor', tempo: 92, tags: ['slow', 'warm'], nested: { not: 'kept' } });
  otherTrackId = await item(otherProjectId, 'Not this project', { key: 'C' });

  boardId = (await createStudioApi(cast.sam.client).createMoodBoard(projectId, cast.sam.id, 'Look', 'free')).board.id;
  const cards = await db(cast.sam.client).from('mood_board_items').insert([
    { board_id: boardId, project_id: projectId, note: 'Warm light', x: 10, y: 10 },
    { board_id: boardId, project_id: projectId, entity_id: trackId, x: 40, y: 10 },
    { board_id: boardId, project_id: projectId, person_id: cast.jordan.id, x: 70, y: 10 },
  ]);
  expect(cards.error).toBeNull();

  cutId = randomUUID();
  cutPath = `${projectId}/${cutId}/rough.mp4`;
  const otherId = randomUUID();
  otherPath = `${projectId}/${otherId}/other.mp4`;
  const bytes = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112]);
  for (const path of [cutPath, otherPath]) {
    const up = await cast.sam.client.storage.from('project-media').upload(path, bytes, { contentType: 'video/mp4' });
    expect(up.error).toBeNull();
  }
  for (const [id, title, path] of [[cutId, 'Rough cut', cutPath], [otherId, 'Not sent', otherPath]]) {
    const m = await cast.sam.client.from('media').insert({ id, project_id: projectId, kind: 'video', title, storage_path: path, mime_type: 'video/mp4', size_bytes: 8, created_by: cast.sam.id });
    expect(m.error).toBeNull();
  }
});
afterAll(async () => {
  await cast?.sam.client.storage.from('project-media').remove([cutPath, otherPath]);
  await destroyCast(cast);
});

describe('a version of a thing', () => {
  it('keeps its label and plain fields, numbered by the database, and never ids or nested objects', async () => {
    const v1 = await save(cast.sam.client, { kind: 'thing', id: trackId }, 'Demo');
    expect(v1.error).toBeNull();
    expect(v1.data.number).toBe(1);
    expect(v1.data.script_id).toBeNull();
    expect(v1.data.snapshot_data).toEqual({ type: 'thing', kind: 'track', label: 'Night drive', fields: { key: 'A minor', tempo: 92, tags: ['slow', 'warm'] } });
    expect(v1.data.snapshot).toBe('Night drive\nkey: A minor\ntags: slow, warm\ntempo: 92');

    const edit = await db(cast.sam.client).from('project_items').update({ fields: { key: 'A minor', tempo: 96 } }).eq('id', trackId);
    expect(edit.error).toBeNull();
    const v2 = await save(cast.jordan.client, { kind: 'thing', id: trackId }, 'Mix');
    expect(v2.error).toBeNull();
    expect(v2.data.number).toBe(2);
    expect(v2.data.snapshot_data.fields).toEqual({ key: 'A minor', tempo: 96 });
  });

  it('a client cannot write the snapshot, and a sent version never changes', async () => {
    const forged = await db(cast.sam.client).from('item_versions').insert({ project_id: projectId, entity_id: trackId, snapshot_data: { type: 'thing', kind: 'track', label: 'Forged' } });
    expect(forged.error).not.toBeNull();
    const v = await save(cast.sam.client, { kind: 'thing', id: trackId });
    expect((await db(cast.sam.client).from('item_versions').update({ status: 'sent' }).eq('id', v.data.id)).error).toBeNull();
    const rewrite = await db(cast.sam.client).from('item_versions').update({ entity_id: null, board_id: boardId }).eq('id', v.data.id);
    expect(rewrite.error).not.toBeNull();
  });

  it('is of exactly one thing, of its own project; Riley can neither make nor see one', async () => {
    const none = await db(cast.sam.client).from('item_versions').insert({ project_id: projectId, label: 'nothing' });
    expect(none.error).not.toBeNull();
    const two = await db(cast.sam.client).from('item_versions').insert({ project_id: projectId, entity_id: trackId, board_id: boardId });
    expect(two.error).not.toBeNull();
    const elsewhere = await save(cast.sam.client, { kind: 'thing', id: otherTrackId });
    expect(elsewhere.error).not.toBeNull();
    expect((await save(cast.riley.client, { kind: 'thing', id: trackId })).error).not.toBeNull();
    expect((await db(cast.riley.client).from('item_versions').select('id').eq('project_id', projectId)).data).toEqual([]);
  });
});

describe('a version of a board', () => {
  it('keeps the cards, frames and the things on them, and leaves people out', async () => {
    const v = await save(cast.sam.client, { kind: 'board', id: boardId }, 'Round 1');
    expect(v.error).toBeNull();
    const data = v.data.snapshot_data;
    expect(data.type).toBe('board');
    expect(data.label).toBe('Look');
    expect(data.items).toHaveLength(2);
    expect(data.items.map((c: any) => c.note ?? c.entity?.label).sort()).toEqual(['Night drive', 'Warm light']);
    expect(JSON.stringify(data)).not.toContain(cast.jordan.id);
  });

  it('a private board’s versions are hidden from crew who cannot see the board', async () => {
    await setCrewRole('viewer');
    const { error } = await admin.from('mood_boards').update({ access: 'private' }).eq('id', boardId);
    expect(error).toBeNull();
    const seen = (await db(cast.jordan.client).from('item_versions').select('id, board_id').eq('project_id', projectId)).data ?? [];
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.filter((v: any) => v.board_id)).toEqual([]);
    expect((await save(cast.jordan.client, { kind: 'board', id: boardId })).error).not.toBeNull();
    await admin.from('mood_boards').update({ access: 'open' }).eq('id', boardId);
    await setCrewRole('contributor');
    const back = (await db(cast.jordan.client).from('item_versions').select('id, board_id').eq('project_id', projectId)).data ?? [];
    expect(back.some((v: any) => v.board_id === boardId)).toBe(true);
  });
});

describe('the review link', () => {
  let token: string;
  let ids: string[];

  it('shows a guest each version in its own shape, and lets them comment and decide', async () => {
    const cut = await save(cast.sam.client, { kind: 'thing', id: cutId }, 'Rough cut 1');
    expect(cut.error).toBeNull();
    expect(cut.data.snapshot_data.media).toEqual({ kind: 'video', storage_path: cutPath, mime_type: 'video/mp4' });
    const drafts = (await db(cast.sam.client).from('item_versions').select('id').eq('project_id', projectId).eq('status', 'draft')).data ?? [];
    for (const d of drafts) expect((await db(cast.sam.client).from('item_versions').update({ status: 'sent' }).eq('id', d.id)).error).toBeNull();
    const sent = (await db(cast.sam.client).from('item_versions').select('id').eq('project_id', projectId).eq('status', 'sent')).data ?? [];
    ids = sent.map((v: any) => v.id);
    const link = await db(cast.sam.client).from('review_links').insert({ project_id: projectId, version_ids: ids, label: 'Round 1' }).select('token').single();
    expect(link.error).toBeNull();
    token = link.data.token;

    const anon = anonClient() as any;
    const review = (await anon.rpc('get_review', { p_token: token })).data;
    const subjects = review.versions.map((v: any) => v.subject).sort();
    expect(subjects).toContain('thing');
    expect(subjects).toContain('board');
    const track = review.versions.find((v: any) => v.subject_id === trackId && v.number === 2);
    expect(track.script_title).toBe('Night drive');
    expect(track.snapshot_data.fields.tempo).toBe(96);
    const board = review.versions.find((v: any) => v.subject === 'board');
    expect(board.script_title).toBe('Look');

    expect((await anon.rpc('add_review_comment', { p_token: token, p_version: board.id, p_name: 'Client', p_body: 'Love the warm light' })).data).toBe(true);
    expect((await anon.rpc('decide_review', { p_token: token, p_version: track.id, p_decision: 'approved', p_name: 'Client' })).data).toBe(true);
    const decided = (await db(cast.sam.client).from('item_versions').select('guest_decision').eq('id', track.id).single()).data;
    expect(decided.guest_decision).toBe('approved');
  });

  it('lets the link load the cut it shows, and only that file, until it is revoked', async () => {
    const anon = anonClient();
    const signed = await anon.storage.from('project-media').createSignedUrls([cutPath, otherPath], 60);
    const byPath = new Map((signed.data ?? []).map((r) => [r.path, r]));
    expect(byPath.get(cutPath)?.signedUrl).toBeTruthy();
    expect(byPath.get(otherPath)?.signedUrl ?? null).toBeNull();
    expect((await db(cast.sam.client).from('review_links').update({ revoked_at: new Date().toISOString() }).eq('token', token)).error).toBeNull();
    const after = await anonClient().storage.from('project-media').createSignedUrls([cutPath], 60);
    expect(after.data?.[0]?.signedUrl ?? null).toBeNull();
  });

  it('a thing’s version passes or blocks no approval gate (the gates read scripts)', async () => {
    const rows = (await db(cast.sam.client).from('item_versions').select('script_id').eq('project_id', projectId)).data ?? [];
    expect(rows.every((r: any) => r.script_id === null)).toBe(true);
  });
});

describe('what a guest sees of a thing', () => {
  it('shows only the guest-safe fields of an open kind, in data and in the plain snapshot text; the team keeps the full snapshot', async () => {
    const item = await db(cast.sam.client).from('project_items').insert({
      project_id: projectId, kind: 'guest', label: 'Mira', fields: { about: 'Warm and wry', contact: 'mira@example.com', rate: 250, notes: 'private note', split: 10, pro: 'IPI 42' },
    }).select('id').single();
    expect(item.error).toBeNull();
    const saved = await save(cast.sam.client, { kind: 'thing', id: item.data.id }, 'Guest card');
    expect(saved.error).toBeNull();
    expect(saved.data.snapshot_data.fields).toMatchObject({ about: 'Warm and wry', contact: 'mira@example.com', rate: 250, notes: 'private note' });
    expect((await db(cast.sam.client).from('item_versions').update({ status: 'sent' }).eq('id', saved.data.id)).error).toBeNull();
    const link = await db(cast.sam.client).from('review_links').insert({ project_id: projectId, version_ids: [saved.data.id], label: 'Guest' }).select('token').single();
    expect(link.error).toBeNull();
    const anon = anonClient() as any;
    const review = (await anon.rpc('get_review', { p_token: link.data.token })).data;
    const v = review.versions.find((x: any) => x.id === saved.data.id);
    expect(v.snapshot_data.fields).toEqual({ about: 'Warm and wry' });
    expect(v.snapshot).toBe('Mira\nabout: Warm and wry');
    expect(JSON.stringify(review)).not.toContain('mira@example.com');
    expect(JSON.stringify(review)).not.toContain('private note');
    expect(JSON.stringify(review)).not.toContain('IPI 42');
  });

  it('shows only the allowlisted columns of a table-backed kind (media notes stay private), including versions sent earlier', async () => {
    expect((await db(cast.sam.client).from('media').update({ notes: 'Private studio note' }).eq('id', cutId)).error).toBeNull();
    const saved = await save(cast.sam.client, { kind: 'thing', id: cutId }, 'Cut for guest');
    expect(saved.error).toBeNull();
    expect(saved.data.snapshot_data.fields.notes).toBe('Private studio note');
    expect((await db(cast.sam.client).from('item_versions').update({ status: 'sent' }).eq('id', saved.data.id)).error).toBeNull();
    const link = await db(cast.sam.client).from('review_links').insert({ project_id: projectId, version_ids: [saved.data.id], label: 'Cut' }).select('token').single();
    expect(link.error).toBeNull();
    const anon = anonClient() as any;
    const review = (await anon.rpc('get_review', { p_token: link.data.token })).data;
    const v = review.versions.find((x: any) => x.id === saved.data.id);
    expect(v.snapshot_data.fields).not.toHaveProperty('notes');
    expect(v.snapshot_data.fields).toMatchObject({ title: 'Rough cut' });
    expect(v.snapshot_data.media).toMatchObject({ kind: 'video', storage_path: cutPath, mime_type: 'video/mp4' });
    expect(v.snapshot).not.toContain('Private studio note');
    expect(JSON.stringify(review)).not.toContain('Private studio note');
  });

  it('shows a media item\'s approved version to a guest in place of the original, and the original when none is approved', async () => {
    const saved = await save(cast.sam.client, { kind: 'thing', id: cutId }, 'Cut with an approved version');
    expect(saved.error).toBeNull();
    expect((await db(cast.sam.client).from('item_versions').update({ status: 'sent' }).eq('id', saved.data.id)).error).toBeNull();
    const link = await db(cast.sam.client).from('review_links').insert({ project_id: projectId, version_ids: [saved.data.id], label: 'Approved' }).select('token').single();
    const anon = anonClient() as any;
    const read = async () => (await anon.rpc('get_review', { p_token: link.data.token })).data.versions.find((x: any) => x.id === saved.data.id).snapshot_data.media;
    expect(await read()).toMatchObject({ storage_path: cutPath });
    const v = await db(cast.sam.client).from('media_versions').insert({ media_id: cutId, label: 'final', external_url: 'https://example.com/final.mp4' }).select('id').single();
    expect(v.error).toBeNull();
    expect(await read()).toMatchObject({ storage_path: cutPath });
    expect((await db(cast.sam.client).from('media_versions').update({ approved_at: new Date().toISOString() }).eq('id', v.data.id)).error).toBeNull();
    const approved = await read();
    expect(approved).toMatchObject({ kind: 'video', external_url: 'https://example.com/final.mp4' });
    expect(approved).not.toHaveProperty('storage_path');
    // The team's own stored version is unchanged.
    expect((await db(cast.sam.client).from('item_versions').select('snapshot_data').eq('id', saved.data.id).single()).data.snapshot_data.media.storage_path).toBe(cutPath);
  });

  it('refuses the helpers to API roles', async () => {
    for (const client of [anonClient(), cast.sam.client]) {
      expect((await (client as any).rpc('guest_thing_view', { p: {} })).error).not.toBeNull();
    }
  });
});

describe('undo of a deleted draft', () => {
  it('puts a thing’s draft back with its number and snapshot', async () => {
    const d = await save(cast.sam.client, { kind: 'thing', id: trackId }, 'To undo');
    expect(d.error).toBeNull();
    expect((await db(cast.sam.client).from('item_versions').delete().eq('id', d.data.id)).error).toBeNull();
    expect((await db(cast.sam.client).rpc('restore_draft_version', { p_version: d.data.id })).error).toBeNull();
    const back = (await db(cast.sam.client).from('item_versions').select('number, entity_id, snapshot_data').eq('id', d.data.id).single()).data;
    expect(back).toEqual({ number: d.data.number, entity_id: trackId, snapshot_data: d.data.snapshot_data });
  });
});

describe('a version keeps the thing’s links (migration 20270102100000)', () => {
  let a: string; let b: string; let c: string; let linkToB: string;
  beforeAll(async () => {
    const item = async (label: string) => {
      const { data, error } = await db(cast.sam.client).from('project_items').insert({ project_id: projectId, kind: 'track', label, fields: {} }).select('id').single();
      expect(error).toBeNull();
      return data.id as string;
    };
    a = await item('Linked A'); b = await item('Linked B'); c = await item('Linked C');
    const made = await db(cast.sam.client).from('links').insert([
      { project_id: projectId, from_entity: a, to_entity: b, kind: 'about' },
      { project_id: projectId, from_entity: c, to_entity: a, kind: 'inspired_by' },
    ]).select('id, to_entity');
    expect(made.error).toBeNull();
    linkToB = made.data.find((l: any) => l.to_entity === b).id;
    // Things only some readers may see: a brand rule (shapers only) and a hidden library item. Linked to A, but never kept in a version.
    const rule = await db(cast.sam.client).from('brand_rules').insert({ project_id: projectId, kind: 'never_say', text: 'Secret brand rule' }).select('id').single();
    expect(rule.error).toBeNull();
    const hiddenId = randomUUID();
    const hidden = await admin.from('media').insert({ id: hiddenId, project_id: projectId, kind: 'image', title: 'Hidden still', external_url: 'https://example.com/h.png', hidden_at: new Date().toISOString(), created_by: cast.sam.id } as any);
    expect(hidden.error).toBeNull();
    const extra = await admin.from('links').insert([
      { project_id: projectId, from_entity: a, to_entity: rule.data.id, kind: 'about', created_by: cast.sam.id },
      { project_id: projectId, from_entity: a, to_entity: hiddenId, kind: 'about', created_by: cast.sam.id },
    ] as any);
    expect(extra.error).toBeNull();
  });

  it('holds each link’s direction, kind and the other thing’s kind and label, never an id; later edits leave it alone', async () => {
    const v1 = await save(cast.sam.client, { kind: 'thing', id: a }, 'Linked');
    expect(v1.error).toBeNull();
    expect(v1.data.snapshot_data.links).toEqual([
      { dir: 'from', kind: 'inspired_by', entity_kind: 'track', label: 'Linked C' },
      { dir: 'to', kind: 'about', entity_kind: 'track', label: 'Linked B' },
    ]);
    expect(JSON.stringify(v1.data.snapshot_data)).not.toContain(b);
    expect(JSON.stringify(v1.data.snapshot_data)).not.toContain(c);
    expect(JSON.stringify(v1.data.snapshot_data)).not.toContain('Secret brand rule');
    expect(JSON.stringify(v1.data.snapshot_data)).not.toContain('Hidden still');
    expect((await db(cast.sam.client).from('links').delete().eq('id', linkToB)).error).toBeNull();
    const v2 = await save(cast.sam.client, { kind: 'thing', id: a }, 'Unlinked');
    expect(v2.data.snapshot_data.links).toEqual([{ dir: 'from', kind: 'inspired_by', entity_kind: 'track', label: 'Linked C' }]);
    const again = (await db(cast.sam.client).from('item_versions').select('snapshot_data').eq('id', v1.data.id).single()).data;
    expect(again.snapshot_data.links).toHaveLength(2);
  });

  it('crew read the kept links, Riley neither makes nor reads a version, and a guest’s view leaves links out', async () => {
    const rows = (await db(cast.jordan.client).from('item_versions').select('snapshot_data').eq('entity_id', a)).data ?? [];
    expect(rows.some((r: any) => (r.snapshot_data.links ?? []).length > 0)).toBe(true);
    expect((await db(cast.riley.client).from('item_versions').select('id').eq('entity_id', a)).data).toEqual([]);
    expect((await save(cast.riley.client, { kind: 'thing', id: a })).error).not.toBeNull();
    const sent = await save(cast.sam.client, { kind: 'thing', id: a }, 'For the client');
    expect((await db(cast.sam.client).from('item_versions').update({ status: 'sent' }).eq('id', sent.data.id)).error).toBeNull();
    const link = await db(cast.sam.client).from('review_links').insert({ project_id: projectId, version_ids: [sent.data.id], label: 'Links' }).select('token').single();
    expect(link.error).toBeNull();
    const review = (await (anonClient() as any).rpc('get_review', { p_token: link.data.token })).data;
    expect(JSON.stringify(review)).not.toContain('Linked C');
    expect(JSON.stringify(review)).not.toContain('inspired_by');
  });
});
