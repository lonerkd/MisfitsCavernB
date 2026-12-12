import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { adminClient, anonClient, createCast, createPersona, destroyCast, PASSWORD, type Cast, type Client, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Moderation, slice 4 (BACKLOG 3.14, migration 20261212000900): the suspension guard on the write paths slices 2 and 3 missed.
// Casey is the platform admin. Sam owns the project and is suspended: every way an owner reaches other people (crew invites,
// channels, review and signing links, production records, mood boards and their share links, casting) refuses him with the
// guard's sentence, and his rows stay as they were. Riley, an outsider, is suspended too: he cannot ask for a credit, send a
// self-tape through a link, or react to a message. Jordan, crew and never suspended, writes as before. Deleting one's own
// work stays allowed, including when a foreign key nulls a column on another row as a result.
type Row = Record<string, unknown>;
type Result = { data: unknown; error: { message: string } | null };
const loose = (c: Client, table: string) =>
  c.from(table as 'projects') as unknown as {
    insert(v: Row): Promise<Result>;
    update(v: Row): { eq(k: string, v: string): Promise<Result> };
    delete(): { eq(k: string, v: string): Promise<Result> };
  };
const rpc = (c: Client, fn: string, args: Record<string, unknown>): Promise<Result> =>
  (c.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<Result>).call(c, fn, args);
const one = async (table: string, row: Row): Promise<string> => {
  const { data, error } = await (adminClient().from(table as 'projects') as unknown as { insert(v: Row): { select(s: string): { single(): Promise<{ data: { id: string } | null; error: unknown }> } } })
    .insert(row).select('id').single();
  if (error || !data) throw error ?? new Error(`no ${table} row`);
  return data.id;
};
const SUSPENDED = /account is suspended/i;

let cast: Cast;
let casey: Persona;
let projectId = '';
let publicChannel = '';
let projectChannel = '';
let messageId = '';
let boardId = '';
let itemId = '';
let candidateId = '';
let dayId = '';
let imageId = '';
let videoId = '';
let recordId = '';
let crewRowId = '';
let tapeToken = '';
let submissionId = '';
let scriptId = '';
let branchId = '';
let reviewLinkId = '';
let tapeRequestId = '';

const suspend = (p: Persona, on: boolean) => rpc(casey.client, 'admin_set_suspended', { p_user: p.id, p_suspended: on });

beforeAll(async () => {
  cast = await createCast();
  casey = await createPersona('casey');
  const db = adminClient();
  await db.from('profiles').update({ is_admin: true }).eq('id', casey.id);
  ({ projectId } = await createCrewedProject(cast, 'Guarded'));
  crewRowId = (await db.from('project_crew').select('id').eq('project_id', projectId).eq('user_id', cast.jordan.id).single()).data!.id;
  publicChannel = await one('channels', { name: `guard-${Date.now()}`, project_id: null, type: 'text', audience: 'users', post_policy: 'viewers', created_by: cast.jordan.id });
  projectChannel = await one('channels', { name: 'crew', project_id: projectId, type: 'text', created_by: cast.sam.id });
  messageId = await one('messages', { sender_id: cast.jordan.id, channel_uuid: publicChannel, content: 'Call time is 7' });
  boardId = await one('mood_boards', { project_id: projectId, name: 'Look', created_by: cast.sam.id });
  itemId = await one('mood_board_items', { project_id: projectId, board_id: boardId, note: 'Warm', created_by: cast.sam.id });
  candidateId = await one('casting_candidates', { project_id: projectId, character_name: 'MAYA', name: 'Ana', created_by: cast.sam.id });
  dayId = await one('casting_audition_days', { project_id: projectId, day_date: '2027-01-05', created_by: cast.sam.id });
  imageId = await one('media', { project_id: projectId, kind: 'image', title: 'Headshot', external_url: 'https://example.com/headshot.jpg', created_by: cast.sam.id });
  videoId = await one('media', { project_id: projectId, kind: 'video', title: 'Reel', external_url: 'https://example.com/reel.mp4', created_by: cast.sam.id });
  recordId = await one('production_records', { project_id: projectId, kind: 'safety', item_id: 'harness', data: { note: 'Checked' }, created_by: cast.sam.id });
  const req = await db.from('casting_tape_requests').insert({ project_id: projectId, character_name: 'MAYA', created_by: cast.sam.id } as never).select('id, token').single();
  if (req.error) throw req.error;
  tapeToken = (req.data as { token: string }).token;
  tapeRequestId = (req.data as { id: string }).id;
  submissionId = await one('casting_tape_submissions', { project_id: projectId, request_id: (req.data as { id: string }).id, character_name: 'MAYA', name: 'Jordan J', url: 'https://vimeo.com/1', user_id: cast.jordan.id });
  scriptId = await one('scripts', { title: 'Draft', created_by: cast.sam.id, project_id: projectId });
  branchId = await one('scripts', { title: 'Draft (branch)', created_by: cast.sam.id, project_id: projectId, branch_of: scriptId });
  const cutScript = await one('scripts', { title: 'Cut', created_by: cast.sam.id, project_id: projectId });
  const versionId = await one('item_versions', { project_id: projectId, script_id: cutScript, label: 'Cut 1', created_by: cast.sam.id });
  const sent = await db.from('item_versions').update({ status: 'sent' } as never).eq('id', versionId);
  if (sent.error) throw sent.error;
  reviewLinkId = await one('review_links', { project_id: projectId, version_ids: [versionId], layer: 'guest', created_by: cast.sam.id });
  const share = await db.from('mood_board_shares').insert({ board_id: boardId, project_id: projectId, created_by: cast.sam.id } as never);
  if (share.error) throw share.error;
  const invite = await db.from('project_crew').insert({ project_id: projectId, user_id: cast.riley.id, status: 'pending', invited_by: cast.sam.id } as never);
  if (invite.error) throw invite.error;
  expect((await suspend(cast.sam, true)).error).toBeNull();
  expect((await suspend(cast.riley, true)).error).toBeNull();
});

afterAll(async () => {
  const db = adminClient();
  await suspend(cast.sam, false);
  await suspend(cast.riley, false);
  await db.from('audit_logs').delete().in('resource_id', [cast.sam.id, cast.riley.id]);
  await db.from('scripts').delete().eq('project_id', projectId);
  await db.from('channels').delete().in('id', [publicChannel, projectChannel]);
  await db.from('projects').delete().eq('id', projectId);
  await db.from('profiles').update({ is_admin: false }).eq('id', casey.id);
  await destroyCast({ ...cast, casey });
});

describe('a suspended owner', () => {
  it('cannot invite crew, open channels, send links, write records, build or share boards, or run casting', async () => {
    const c = cast.sam.client;
    const inserts: Array<[string, Row]> = [
      ['project_crew', { project_id: projectId, user_id: cast.riley.id, status: 'pending' }],
      ['channels', { name: 'new', project_id: projectId, type: 'text' }],
      ['channel_members', { channel_id: projectChannel, user_id: cast.riley.id }],
      ['review_links', { project_id: projectId, version_ids: [randomUUID()] }],
      ['signing_requests', { project_id: projectId, title: 'Release', body: 'I agree.' }],
      ['production_records', { project_id: projectId, kind: 'safety', item_id: 'rigging' }],
      ['production_record_departments', { kind: 'safety', department: 'Camera' }],
      ['mood_boards', { project_id: projectId, name: 'Another' }],
      ['mood_board_items', { project_id: projectId, board_id: boardId, note: 'Cold' }],
      ['mood_board_pins', { project_id: projectId, item_id: itemId, text: 'Here', x: 10, y: 10 }],
      ['mood_board_shares', { project_id: projectId, board_id: boardId }],
      ['casting_candidates', { project_id: projectId, character_name: 'MAYA', name: 'Bea' }],
      ['casting_notes', { project_id: projectId, character_name: 'MAYA', note: 'Strong read' }],
      ['casting_auditions', { project_id: projectId, character_name: 'MAYA', crew_user_id: cast.jordan.id, scheduled_at: '2027-01-05T10:00:00Z' }],
      ['casting_history', { project_id: projectId, character_name: 'MAYA', action: 'shortlisted' }],
      ['casting_audition_days', { project_id: projectId, day_date: '2027-01-06' }],
      ['casting_audition_slots', { project_id: projectId, candidate_id: candidateId, day_id: dayId, slot_time: '10:00' }],
      ['casting_candidate_photos', { project_id: projectId, candidate_id: candidateId, media_id: imageId }],
      ['casting_candidate_tapes', { project_id: projectId, candidate_id: candidateId, media_id: videoId }],
      ['casting_tape_requests', { project_id: projectId, character_name: 'REX' }],
      ['character_castings', { project_id: projectId, character_name: 'MAYA', crew_user_id: cast.jordan.id }],
      ['hub_posts', { title: 'Hello' }],
      ['hub_incident_updates', { post_id: randomUUID(), body: 'Fixed' }],
    ];
    for (const [table, row] of inserts) {
      const r = await loose(c, table).insert(row);
      expect(r.error?.message, table).toMatch(SUSPENDED);
    }
  });

  it('cannot change what is already there; the rows are unchanged', async () => {
    const c = cast.sam.client;
    const updates: Array<[string, string, Row]> = [
      ['mood_boards', boardId, { name: 'Renamed' }],
      ['mood_board_items', itemId, { note: 'Changed' }],
      ['casting_candidates', candidateId, { note: 'Changed' }],
      ['casting_audition_days', dayId, { day_date: '2027-02-01' }],
      ['production_records', recordId, { data: { note: 'Changed' } }],
      ['project_crew', crewRowId, { day_rate: 900 }],
      ['channels', projectChannel, { name: 'renamed' }],
      ['casting_tape_submissions', submissionId, { status: 'accepted' }],
    ];
    for (const [table, id, patch] of updates) {
      const r = await loose(c, table).update(patch).eq('id', id);
      expect(r.error?.message, table).toMatch(SUSPENDED);
    }
    const db = adminClient();
    expect((await db.from('mood_boards').select('name').eq('id', boardId).single()).data?.name).toBe('Look');
    expect((await db.from('casting_candidates').select('note').eq('id', candidateId).single()).data?.note).toBeNull();
    expect((await db.from('project_crew').select('day_rate').eq('id', crewRowId).single()).data?.day_rate).toBeNull();
    expect((await db.from('casting_tape_submissions').select('status').eq('id', submissionId).single()).data?.status).toBe('new');
  });

  it('cannot rename a character, because the rename rewrites the casting rows', async () => {
    const db = adminClient();
    const character = (await db.from('characters').select('id').eq('project_id', projectId).eq('name', 'MAYA').single()).data!;
    const r = await loose(cast.sam.client, 'characters').update({ name: 'MAIA' }).eq('id', character.id);
    expect(r.error?.message).toMatch(SUSPENDED);
    expect((await db.from('casting_candidates').select('character_name').eq('id', candidateId).single()).data?.character_name).toBe('MAYA');
  });

  it('can still delete their own work, even when a foreign key then nulls a column on another row', async () => {
    const db = adminClient();
    expect((await loose(cast.sam.client, 'scripts').delete().eq('id', scriptId)).error).toBeNull();
    expect((await db.from('scripts').select('id').eq('id', scriptId)).data).toEqual([]);
    expect((await db.from('scripts').select('branch_of').eq('id', branchId).single()).data?.branch_of).toBeNull();
    expect((await loose(cast.sam.client, 'casting_candidates').delete().eq('id', candidateId)).error).toBeNull();
    expect((await db.from('casting_candidates').select('id').eq('id', candidateId)).data).toEqual([]);
  });
});

describe('a suspended outsider', () => {
  it('cannot ask for a credit, send a self-tape through a link, or react to a message', async () => {
    const c = cast.riley.client;
    expect((await loose(c, 'credit_requests').insert({ project_id: projectId, requester_id: cast.riley.id, craft: 'Gaffer' })).error?.message).toMatch(SUSPENDED);
    expect((await rpc(c, 'submit_casting_tape', { p_token: tapeToken, p_name: 'Riley R', p_url: 'https://vimeo.com/2', p_note: null })).error?.message).toMatch(SUSPENDED);
    expect((await rpc(c, 'toggle_message_reaction', { p_message: messageId, p_emoji: '👍' })).error?.message).toMatch(SUSPENDED);
    const db = adminClient();
    expect((await db.from('credit_requests').select('id').eq('requester_id', cast.riley.id)).data).toEqual([]);
    expect((await db.from('casting_tape_submissions').select('id').eq('user_id', cast.riley.id)).data).toEqual([]);
    expect((await db.from('messages').select('reactions').eq('id', messageId).single()).data?.reactions).toEqual({});
  });
});

describe('taking back what was sent', () => {
  it('a suspended owner can revoke a review link, close a tape link and cut a board share short', async () => {
    const c = cast.sam.client;
    const now = new Date().toISOString();
    expect((await loose(c, 'review_links').update({ revoked_at: now }).eq('id', reviewLinkId)).error).toBeNull();
    expect((await loose(c, 'casting_tape_requests').update({ revoked_at: now }).eq('id', tapeRequestId)).error).toBeNull();
    expect((await loose(c, 'mood_board_shares').update({ expires_at: now }).eq('board_id', boardId)).error).toBeNull();
    const db = adminClient();
    expect((await db.from('review_links').select('revoked_at').eq('id', reviewLinkId).single()).data?.revoked_at).not.toBeNull();
    expect((await db.from('casting_tape_requests').select('revoked_at').eq('id', tapeRequestId).single()).data?.revoked_at).not.toBeNull();
    expect((await db.from('mood_board_shares').select('expires_at').eq('board_id', boardId).single()).data?.expires_at).not.toBeNull();
  });

  it('but cannot reopen a link once it is revoked', async () => {
    const r = await loose(cast.sam.client, 'review_links').update({ revoked_at: null }).eq('id', reviewLinkId);
    expect(r.error?.message).toMatch(SUSPENDED);
  });

  it('a suspended outsider can decline a crew invitation', async () => {
    expect((await rpc(cast.riley.client, 'respond_to_crew_invitation', { p_project: projectId, p_accept: false })).error).toBeNull();
    expect((await adminClient().from('project_crew').select('status').eq('project_id', projectId).eq('user_id', cast.riley.id).single()).data?.status).toBe('declined');
  });
});

describe('everyone else', () => {
  it('Jordan, never suspended, still reacts and builds a board', async () => {
    expect((await rpc(cast.jordan.client, 'toggle_message_reaction', { p_message: messageId, p_emoji: '👍' })).error).toBeNull();
    expect((await loose(cast.jordan.client, 'mood_boards').insert({ project_id: projectId, name: 'Jordan board', created_by: cast.jordan.id })).error).toBeNull();
  });

  it('reinstated, Sam signs in and writes again', async () => {
    expect((await suspend(cast.sam, false)).error).toBeNull();
    const fresh = anonClient();
    expect((await fresh.auth.signInWithPassword({ email: cast.sam.email, password: PASSWORD })).error).toBeNull();
    expect((await loose(fresh, 'mood_boards').update({ name: 'Look 2' }).eq('id', boardId)).error).toBeNull();
    expect((await adminClient().from('mood_boards').select('name').eq('id', boardId).single()).data?.name).toBe('Look 2');
  });
});
