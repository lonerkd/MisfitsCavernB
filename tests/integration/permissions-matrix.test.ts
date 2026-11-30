import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { adminClient, createPersona, destroyCast, type Client, type Persona } from './support/personas';
import { CAPABILITY_KEYS, TIER_CAPABILITIES } from '@/lib/roles/access-map';

// The permissions matrix (plan §7): one real write per area, walked by everyone who might try it.
//   sam      the owner                                     ✅ always
//   holder   a contributor whose craft gives the capability ✅
//   plain    a contributor with no craft (comment, contribute) ❌ unless the access level gives it
//   viewer   a view-only member with the same craft          ❌ for anything that edits, even when granted (the ceiling)
//   pending  invited with the same craft, not yet accepted   ❌
//   riley    an outsider                                     ❌, and reads nothing
//   the holder on a private project                          ❌
const admin = adminClient();
let sam: Persona, holder: Persona, plain: Persona, viewer: Persona, pending: Persona, riley: Persona;
let projectId: string;
let privateId: string;
let sceneId: string;
let boardId: string;
let scriptId: string;

type Write = (c: Client, me: string, pid: string) => PromiseLike<{ data: unknown[] | null; error: unknown }>;
interface Area { cap: (typeof CAPABILITY_KEYS)[number]; craft: string | null; write: Write }

const uniq = () => randomUUID().slice(0, 8);
const AREAS: Area[] = [
  { cap: 'project.setup', craft: 'Producer', write: (c, _me, pid) => c.from('brand_rules').insert({ project_id: pid, kind: 'tone_note', text: `Warm ${uniq()}` }).select('id') },
  { cap: 'project.contribute', craft: null, write: (c, _me, pid) => c.from('project_tasks').insert({ project_id: pid, title: `Call the venue ${uniq()}` }).select('id') },
  { cap: 'script.write', craft: 'Writer', write: (c, me, pid) => c.from('scripts').insert({ title: 'Draft', content: '', project_id: pid, created_by: me, last_edited_by: me }).select('id') },
  { cap: 'breakdown.write', craft: 'Script supervisor', write: (c, _me, pid) => c.from('breakdown_categories').insert({ project_id: pid, key: `k${uniq()}`, label: 'Special', color: '#888888' }).select('id') },
  { cap: 'shots.write', craft: 'Camera operator', write: (c, _me, pid) => c.from('shots').insert({ project_id: pid, scene_id: pid === projectId ? sceneId : randomUUID(), shot_number: uniq() }).select('id') },
  { cap: 'schedule.write', craft: 'Second assistant director', write: (c, _me, pid) => c.from('shoot_days').insert({ project_id: pid, day_number: 100 + Math.floor(Math.random() * 100000) }).select('id') },
  { cap: 'locations.write', craft: 'Location manager', write: (c, _me, pid) => c.from('project_locations').insert({ project_id: pid, name: `THE BARN ${uniq().toUpperCase()}` }).select('id') },
  { cap: 'media.write', craft: 'Production assistant', write: (c, me, pid) => c.from('mood_boards').insert({ project_id: pid, name: `Look ${uniq()}`, created_by: me }).select('id') },
  { cap: 'media.curate', craft: 'Production designer', write: (c, _me, pid) => c.from('mood_boards').update({ name: `Locked ${uniq()}` }).eq('id', pid === projectId ? boardId : randomUUID()).select('id') },
  { cap: 'share.publish', craft: 'Story editor', write: async (c, me, pid) => {
    // A fresh board each time: a board has one live link.
    const b = await admin.from('mood_boards').insert({ project_id: pid, name: `Shared ${uniq()}`, created_by: sam.id }).select('id').single();
    return c.from('mood_board_shares').insert({ project_id: pid, board_id: b.data!.id, token: randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, ''), created_by: me }).select('board_id');
  } },
  { cap: 'budget.write', craft: 'Production accountant', write: (c, _me, pid) => c.from('budget_items').insert({ project_id: pid, category: 'Camera' }).select('id') },
  { cap: 'casting.decide', craft: 'Casting director', write: (c, me, pid) => c.from('casting_notes').insert({ project_id: pid, character_name: 'ALEX', note: 'Strong read', created_by: me }).select('id') },
  { cap: 'paperwork.write', craft: 'Production accountant', write: (c, _me, pid) => c.from('project_documents').insert({ project_id: pid, kind: 'other', title: `Deal ${uniq()}` }).select('id') },
  { cap: 'post.write', craft: 'Editor', write: (c, _me, pid) => c.from('post_items').insert({ project_id: pid, kind: 'deliverable', title: `DCP ${uniq()}` }).select('id') },
  { cap: 'review.request', craft: 'Writer', write: (c, _me, pid) => c.from('item_versions').insert({ project_id: pid, script_id: pid === projectId ? scriptId : randomUUID(), label: 'Round' }).select('id') },
  { cap: 'release.write', craft: 'Showrunner', write: (c, _me, pid) => c.from('campaigns').insert({ project_id: pid, title: `Launch ${uniq()}`, platform: 'Instagram' }).select('id') },
  { cap: 'crew.hire', craft: 'Line producer', write: (c, me, pid) => c.from('jobs').insert({ project_id: pid, created_by: me, role: 'Gaffer', title: `Gaffer ${uniq()}` }).select('id') },
];

const ok = async (w: ReturnType<Write>) => { const r = await w; if (process.env.MATRIX_DEBUG && r.error) console.log(JSON.stringify(r.error)); return !r.error && (r.data ?? []).length === 1; };

const setCrew = async (p: Persona, pid: string, craft: string | null, role: string, status = 'confirmed') => {
  await admin.from('crew_capability_overrides').delete().eq('project_id', pid).eq('user_id', p.id);
  const r = await admin.from('project_crew').upsert({ project_id: pid, user_id: p.id, craft, role, status }, { onConflict: 'project_id,user_id' });
  expect(r.error).toBeNull();
};

beforeAll(async () => {
  [sam, holder, plain, viewer, pending, riley] = await Promise.all(['sam', 'holder', 'plain', 'viewer', 'pending', 'riley'].map((l) => createPersona(l)));
  const p = await sam.client.from('projects').insert({ title: 'Matrix', creator_id: sam.id }).select('id').single();
  expect(p.error).toBeNull();
  projectId = p.data!.id;
  const q = await sam.client.from('projects').insert({ title: 'Matrix, private', creator_id: sam.id, visibility: 'private' }).select('id').single();
  expect(q.error).toBeNull();
  privateId = q.data!.id;
  await setCrew(plain, projectId, null, 'contributor');
  const scene = await admin.from('scenes').insert({ project_id: projectId, scene_number: '1', title: 'INT. BARN - DAY', heading: 'INT. BARN - DAY' }).select('id').single();
  expect(scene.error).toBeNull();
  sceneId = scene.data!.id;
  // A locked board of the owner's: only a curator (or its creator) changes it.
  const board = await sam.client.from('mood_boards').insert({ project_id: projectId, name: 'Locked look', created_by: sam.id, access: 'view' }).select('id').single();
  expect(board.error).toBeNull();
  boardId = board.data!.id;
  const script = await sam.client.from('scripts').insert({ title: 'Shooting', content: '', project_id: projectId, created_by: sam.id, last_edited_by: sam.id }).select('id').single();
  expect(script.error).toBeNull();
  scriptId = script.data!.id;
});
afterAll(async () => {
  await admin.from('projects').delete().in('id', [projectId, privateId]);
  await destroyCast({ sam, holder, plain, viewer, pending, riley });
});

describe.each(AREAS)('$cap', ({ cap, craft, write }) => {
  const fromLevel = (TIER_CAPABILITIES.contributor as ReadonlyArray<string>).includes(cap);
  beforeAll(async () => {
    await setCrew(holder, projectId, craft, 'contributor');
    await setCrew(viewer, projectId, craft, 'viewer');
    await setCrew(pending, projectId, craft, 'contributor', 'pending');
    await setCrew(holder, privateId, craft, 'contributor');
  });

  it('the owner and the holder may; a contributor without it may not', async () => {
    expect(await ok(write(sam.client, sam.id, projectId))).toBe(true);
    expect(await ok(write(holder.client, holder.id, projectId))).toBe(true);
    if (!fromLevel && cap !== 'crew.hire') expect(await ok(write(plain.client, plain.id, projectId))).toBe(false);
  });

  it('a viewer may not, even when the owner grants it', async () => {
    expect(await ok(write(viewer.client, viewer.id, projectId))).toBe(false);
    expect((await admin.from('crew_capability_overrides').insert({ project_id: projectId, user_id: viewer.id, capability: cap, granted: true })).error).toBeNull();
    expect(await ok(write(viewer.client, viewer.id, projectId))).toBe(false);
  });

  it('an invitee who has not accepted, the holder on a private project, and an outsider may not', async () => {
    expect(await ok(write(pending.client, pending.id, projectId))).toBe(false);
    expect(await ok(write(holder.client, holder.id, privateId))).toBe(false);
    expect(await ok(write(riley.client, riley.id, projectId))).toBe(false);
  });
});

describe('the owner can switch one capability off', () => {
  it('a writer whose script.write is removed can no longer write', async () => {
    await setCrew(holder, projectId, 'Writer', 'contributor');
    expect((await admin.from('crew_capability_overrides').insert({ project_id: projectId, user_id: holder.id, capability: 'script.write', granted: false })).error).toBeNull();
    expect(await ok(AREAS.find((a) => a.cap === 'script.write')!.write(holder.client, holder.id, projectId))).toBe(false);
  });
});

describe('reading', () => {
  it('an outsider and an invitee read nothing of the project; a member reads its scenes', async () => {
    for (const p of [riley, pending]) {
      expect((await p.client.from('projects').select('id').eq('id', projectId)).data ?? []).toEqual([]);
      expect((await p.client.from('scenes').select('id').eq('project_id', projectId)).data ?? []).toEqual([]);
      expect((await p.client.from('scripts').select('id').eq('project_id', projectId)).data ?? []).toEqual([]);
    }
    expect((await viewer.client.from('scenes').select('id').eq('project_id', projectId)).data).toHaveLength(1);
  });

  it('the budget, casting submissions and paperwork are read only with their read capability', async () => {
    await setCrew(holder, projectId, 'Production accountant', 'contributor');
    expect(((await holder.client.from('budget_items').select('id').eq('project_id', projectId)).data ?? []).length).toBeGreaterThan(0);
    expect(((await holder.client.from('project_documents').select('id').eq('project_id', projectId)).data ?? []).length).toBeGreaterThan(0);
    expect((await holder.client.from('casting_notes').select('id').eq('project_id', projectId)).data ?? []).toEqual([]);
    for (const p of [plain, riley]) {
      expect((await p.client.from('budget_items').select('id').eq('project_id', projectId)).data ?? []).toEqual([]);
      expect((await p.client.from('project_documents').select('id').eq('project_id', projectId)).data ?? []).toEqual([]);
      expect((await p.client.from('casting_notes').select('id').eq('project_id', projectId)).data ?? []).toEqual([]);
    }
  });

  it('review links and schedule versions are for the people who make them', async () => {
    expect((await plain.client.from('review_links').select('id').eq('project_id', projectId)).error).toBeNull();
    expect((await plain.client.from('schedule_versions').select('id').eq('project_id', projectId)).data ?? []).toEqual([]);
  });
});

describe('refusals name their permission', () => {
  it('issuing a call sheet without callsheet.issue says which permission it needs', async () => {
    const sheet = await admin.from('call_sheets').insert({ project_id: projectId, shoot_day: 1, shoot_date: '2027-01-04' }).select('id').single();
    expect(sheet.error).toBeNull();
    await setCrew(holder, projectId, 'Writer', 'contributor');
    const r = await holder.client.rpc('issue_call_sheet', { p_sheet: sheet.data!.id });
    expect(r.error?.code).toBe('42501');
    expect(r.error?.hint).toBe('capability:callsheet.issue');
    expect(r.error?.message).toContain('Issue call sheets');
  });
});
