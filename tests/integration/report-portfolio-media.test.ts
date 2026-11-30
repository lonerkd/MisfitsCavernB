import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, createPersona, destroyCast, adminClient, anonClient, type Cast, type Persona } from './support/personas';

// Reporting a portfolio piece and a media item. Casey is the platform admin;
// Jordan authors both things (the piece, and a media item on Sam's project);
// Riley is the outsider and the reporter.
let cast: Cast;
let casey: Persona;
let pieceId = '';
let mediaId = '';
let projectId = '';
const reports = { portfolio: '', media: '' };

beforeAll(async () => {
  cast = await createCast();
  casey = await createPersona('casey');
  const db = adminClient();
  await db.from('profiles').update({ is_admin: true }).eq('id', casey.id);
  const piece = await db.from('portfolio_projects').insert({ user_id: cast.jordan.id, title: 'Night Shift', visibility: 'unlisted' }).select('id').single();
  if (piece.error) throw piece.error;
  pieceId = piece.data.id;
  const project = await db.from('projects').insert({ creator_id: cast.sam.id, title: `report-media-${Date.now()}` }).select('id').single();
  if (project.error) throw project.error;
  projectId = project.data.id;
  const item = await db.from('media').insert({ project_id: projectId, kind: 'link', title: 'Ref', external_url: 'https://example.com/a', created_by: cast.jordan.id }).select('id').single();
  if (item.error) throw item.error;
  mediaId = item.data.id;
});
afterAll(async () => {
  const db = adminClient();
  const ids = Object.values(reports).filter(Boolean);
  await db.from('audit_logs').delete().in('resource_id', [...ids, cast.jordan.id]);
  await db.from('reports').delete().in('id', ids);
  await db.from('projects').delete().eq('id', projectId);
  await db.from('portfolio_projects').delete().eq('id', pieceId);
  await db.from('profiles').update({ is_admin: false }).eq('id', casey.id);
  await destroyCast({ ...cast, casey });
});

describe('reporting a piece and a media item', () => {
  it('a signed-in person reports each once; anon cannot', async () => {
    for (const [kind, target] of [['portfolio', pieceId], ['media', mediaId]] as const) {
      const row = { kind, target_id: target, reason: 'Not theirs' };
      const first = await cast.riley.client.from('reports').insert(row).select('id').single();
      expect(first.error).toBeNull();
      reports[kind] = first.data!.id;
      expect((await cast.riley.client.from('reports').insert(row)).error?.code).toBe('23505');
      expect((await anonClient().from('reports').insert(row)).error).not.toBeNull();
    }
  });

  it('the author cannot see the reports; the admin sees both', async () => {
    const ids = Object.values(reports);
    expect((await cast.jordan.client.from('reports').select('id').in('id', ids)).data ?? []).toEqual([]);
    expect((await casey.client.from('reports').select('id').in('id', ids)).data ?? []).toHaveLength(2);
  });

  it('only an admin reads the reported thing, and a private piece gives no token', async () => {
    for (const c of [cast.sam.client, cast.jordan.client, cast.riley.client, anonClient()]) {
      expect((await c.rpc('admin_reported_item', { p_report: reports.media })).error).not.toBeNull();
    }
    const media = await casey.client.rpc('admin_reported_item', { p_report: reports.media });
    expect(media.data).toEqual([{ title: 'Ref', detail: 'link', share_token: null, external_url: 'https://example.com/a' }]);
    const open = await casey.client.rpc('admin_reported_item', { p_report: reports.portfolio });
    expect(open.data?.[0].share_token).toBeTruthy();
    await adminClient().from('portfolio_projects').update({ visibility: 'private' }).eq('id', pieceId);
    const closed = await casey.client.rpc('admin_reported_item', { p_report: reports.portfolio });
    expect(closed.data?.[0].share_token).toBeNull();
  });

  it('the queue knows the author, cannot hide either, can suspend, and tells the reporter', async () => {
    for (const rid of Object.values(reports)) {
      const target = await casey.client.rpc('admin_report_target', { p_report: rid });
      expect(target.data?.[0]).toMatchObject({ author_id: cast.jordan.id, hidden: false });
      expect((await casey.client.rpc('admin_moderate_report', { p_report: rid, p_action: 'hide', p_reason: 'x' })).error).not.toBeNull();
    }
    expect((await casey.client.rpc('admin_moderate_report', { p_report: reports.media, p_action: 'suspend', p_reason: 'Stolen work' })).error).toBeNull();
    expect((await casey.client.rpc('admin_set_suspended', { p_user: cast.jordan.id, p_suspended: false })).error).toBeNull();
    const note = await adminClient().from('notifications').select('body').eq('user_id', cast.riley.id).eq('type', 'report');
    expect(note.data?.[0].body).toContain('a media item');
  });
});
