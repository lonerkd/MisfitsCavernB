import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, setVisibility } from './support/project';

// Media versions (3.91): everyone who can see a media item sees its versions and which one is approved; only
// people who shape the project add or remove them, and only the owner approves or withdraws; one approved version at a time; the
// number and the approver are never the client's to set; an outsider sees nothing.
let cast: Cast;
let mediaId: string;
let projectId: string;
const sam = () => cast.sam.client;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Versions project'));
  const m = await sam().from('media').insert({ project_id: projectId, kind: 'link', title: 'Poster', external_url: 'https://example.com/p', created_by: cast.sam.id }).select('id').single();
  expect(m.error).toBeNull();
  mediaId = m.data!.id;
}, 60_000);
afterAll(async () => { await destroyCast(cast); });

const add = (client: typeof cast.sam.client, label: string, extra: Record<string, unknown> = {}) =>
  client.from('media_versions').insert({ media_id: mediaId, label, external_url: `https://example.com/${label}`, ...extra }).select('id, version_no, approved_at, approved_by').single();

describe('media versions', () => {
  let v1: string;
  let v2: string;

  it('the owner adds versions and the database numbers them', async () => {
    const a = await add(sam(), 'rough');
    const b = await add(sam(), 'final');
    expect(a.error).toBeNull();
    expect(b.error).toBeNull();
    expect([a.data!.version_no, b.data!.version_no]).toEqual([1, 2]);
    expect(a.data!.approved_at).toBeNull();
    v1 = a.data!.id; v2 = b.data!.id;
  });

  it('a client cannot choose the number or arrive approved', async () => {
    const r = await add(sam(), 'forged', { version_no: 99 });
    expect(r.error).not.toBeNull(); // version_no is not an insertable column
    const s = await add(sam(), 'sneaky', { approved_at: new Date().toISOString() });
    expect(s.error).not.toBeNull();
  });

  it('the owner approves one, and approving a second needs the first withdrawn', async () => {
    const ok = await sam().from('media_versions').update({ approved_at: new Date().toISOString() }).eq('id', v1).select('approved_by').single();
    expect(ok.error).toBeNull();
    expect(ok.data!.approved_by).toBe(cast.sam.id);
    const two = await sam().from('media_versions').update({ approved_at: new Date().toISOString() }).eq('id', v2);
    expect(two.error).not.toBeNull();
    const withdraw = await sam().from('media_versions').update({ approved_at: null }).eq('id', v1).select('approved_by').single();
    expect(withdraw.error).toBeNull();
    expect(withdraw.data!.approved_by).toBeNull();
    const now = await sam().from('media_versions').update({ approved_at: new Date().toISOString() }).eq('id', v2);
    expect(now.error).toBeNull();
  });

  it('approving is the owner\'s alone: a contributor, a lead and an outsider can neither withdraw nor approve', async () => {
    // v2 is approved by Sam. Jordan is a contributor by default (owner decision 2026-12-26: the owner reviews first).
    const c = await cast.jordan.client.from('media_versions').update({ approved_at: null }).eq('id', v2).select('id');
    expect(c.data ?? []).toHaveLength(0);
    const o = await cast.riley.client.from('media_versions').update({ approved_at: null }).eq('id', v2).select('id');
    expect(o.data ?? []).toHaveLength(0);
    expect((await adminClient().from('project_crew').update({ role: 'lead' }).eq('project_id', projectId).eq('user_id', cast.jordan.id)).error).toBeNull();
    try {
      const l = await cast.jordan.client.from('media_versions').update({ approved_at: null }).eq('id', v2).select('id');
      expect(l.data ?? []).toHaveLength(0);
      const v3 = await add(cast.jordan.client, 'lead-added');
      expect(v3.error).toBeNull();
      expect(v3.data!.approved_at).toBeNull();
      const self = await cast.jordan.client.from('media_versions').update({ approved_at: new Date().toISOString() }).eq('id', v3.data!.id).select('id');
      expect(self.data ?? []).toHaveLength(0);
      expect((await adminClient().from('media_versions').select('approved_at').eq('id', v2).single()).data!.approved_at).not.toBeNull();
      await adminClient().from('media_versions').delete().eq('id', v3.data!.id);
    } finally {
      expect((await adminClient().from('project_crew').update({ role: 'contributor' }).eq('project_id', projectId).eq('user_id', cast.jordan.id)).error).toBeNull();
    }
  });

  it('a confirmed contributor shapes the project, so adds versions as the other shaping tools allow', async () => {
    const mine = await add(cast.jordan.client, 'contributor-added');
    expect(mine.error).toBeNull();
    expect((await cast.jordan.client.from('media_versions').delete().eq('id', mine.data!.id).select('id')).data).toHaveLength(1);
  });

  it('a viewer sees the versions and the approved one but changes nothing', async () => {
    // Jordan is a contributor by default and so shapes (internal.can_shape_project); the read-only crew are viewers.
    expect((await adminClient().from('project_crew').update({ role: 'viewer' }).eq('project_id', projectId).eq('user_id', cast.jordan.id)).error).toBeNull();
    const read = await cast.jordan.client.from('media_versions').select('id, approved_at').eq('media_id', mediaId);
    expect(read.data).toHaveLength(2);
    expect(read.data!.find((v) => v.id === v2)!.approved_at).not.toBeNull();
    const w = await cast.jordan.client.from('media_versions').update({ approved_at: null }).eq('id', v2).select('id');
    expect(w.data ?? []).toHaveLength(0);
    const i = await add(cast.jordan.client, 'crew-added');
    expect(i.error).not.toBeNull();
    const d = await cast.jordan.client.from('media_versions').delete().eq('id', v1).select('id');
    expect(d.data ?? []).toHaveLength(0);
  });

  it('an outsider sees nothing and can add nothing', async () => {
    const read = await cast.riley.client.from('media_versions').select('id').eq('media_id', mediaId);
    expect(read.data ?? []).toHaveLength(0);
    expect((await add(cast.riley.client, 'outsider')).error).not.toBeNull();
  });

  it('the owner removes a version', async () => {
    const d = await sam().from('media_versions').delete().eq('id', v1).select('id');
    expect(d.data).toHaveLength(1);
    expect((await adminClient().from('media_versions').select('id').eq('media_id', mediaId)).data).toHaveLength(1);
  });

  it('a shared board shows a guest the approved version of a card\'s media, and nothing else changes', async () => {
    const mid = (await sam().from('media').insert({ project_id: projectId, kind: 'link', title: 'Card', external_url: 'https://example.com/original', created_by: cast.sam.id }).select('id').single()).data!.id;
    const board = (await sam().from('mood_boards').insert({ project_id: projectId, name: 'Guests', template: 'free', created_by: cast.sam.id }).select('id').single()).data!.id;
    expect((await sam().from('mood_board_items').insert({ board_id: board, project_id: projectId, media_id: mid, x: 5, y: 5 })).error).toBeNull();
    const share = await sam().from('mood_board_shares').insert({ board_id: board, project_id: projectId }).select('token').single();
    expect(share.error).toBeNull();
    const anon = anonClient() as any;
    const cardMedia = async () => (await anon.rpc('get_shared_board', { p_token: share.data!.token })).data.items[0].media;
    const v = await sam().from('media_versions').insert({ media_id: mid, label: 'cut', external_url: 'https://example.com/approved' }).select('id').single();
    expect(v.error).toBeNull();
    expect(await cardMedia()).toMatchObject({ external_url: 'https://example.com/original' });
    expect((await sam().from('media_versions').update({ approved_at: new Date().toISOString() }).eq('id', v.data!.id)).error).toBeNull();
    expect(await cardMedia()).toMatchObject({ id: mid, external_url: 'https://example.com/approved' });
    expect((await sam().from('media_versions').update({ approved_at: null }).eq('id', v.data!.id)).error).toBeNull();
    expect(await cardMedia()).toMatchObject({ external_url: 'https://example.com/original' });
  });

  it('the link-share lookbook shows a guest the approved version too', async () => {
    const shared = await createCrewedProject(cast, 'Lookbook project');
    await setVisibility(cast, shared.projectId, 'link');
    const mid = (await sam().from('media').insert({ project_id: shared.projectId, kind: 'link', title: 'Look', external_url: 'https://example.com/look-original', shared: true, created_by: cast.sam.id }).select('id').single()).data!.id;
    const anon = anonClient() as any;
    const urlOf = async () => (await anon.rpc('get_shared_lookbook', { p_token: shared.shareToken })).data.media.find((m: any) => m.id === mid).external_url;
    expect(await urlOf()).toBe('https://example.com/look-original');
    const v = await sam().from('media_versions').insert({ media_id: mid, label: 'final', external_url: 'https://example.com/look-approved' }).select('id').single();
    expect(v.error).toBeNull();
    expect(await urlOf()).toBe('https://example.com/look-original');
    expect((await sam().from('media_versions').update({ approved_at: new Date().toISOString() }).eq('id', v.data!.id)).error).toBeNull();
    expect(await urlOf()).toBe('https://example.com/look-approved');
  });
});
