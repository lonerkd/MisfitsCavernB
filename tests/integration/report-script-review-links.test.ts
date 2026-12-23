import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, createPersona, destroyCast, adminClient, anonClient, type Cast, type Persona } from './support/personas';
import { createCrewedProject, createScript, setVisibility } from './support/project';

// Reporting a shared script (/s/<token>) and a review link (/review/<token>), and an admin closing the link (BACKLOG 3.14).
// Sam owns both; Jordan is crew; Riley is the outsider who holds the links and reports; Casey is the admin.
let cast: Cast;
let casey: Persona;
let projectId = '';
let scriptId = '';
let scriptToken = '';
let linkId = '';
let linkToken = '';
const reports = { script: '', review: '' };

beforeAll(async () => {
  cast = await createCast();
  casey = await createPersona('casey');
  await adminClient().from('profiles').update({ is_admin: true }).eq('id', casey.id);
  projectId = (await createCrewedProject(cast, `report-script-${Date.now()}`)).projectId;
  await setVisibility(cast, projectId, 'team');
  scriptId = await createScript(cast, projectId, 'INT. ROOM - DAY');
  const shared = await cast.sam.client.from('scripts').update({ shared: true }).eq('id', scriptId).select('share_token').single();
  if (shared.error) throw shared.error;
  scriptToken = shared.data.share_token as string;
  const version = await cast.sam.client.from('item_versions').insert({ project_id: projectId, script_id: scriptId, label: 'Client round' }).select('id').single();
  if (version.error) throw version.error;
  const sent = await cast.sam.client.from('item_versions').update({ status: 'sent' }).eq('id', version.data.id);
  if (sent.error) throw sent.error;
  const link = await cast.sam.client.from('review_links').insert({ project_id: projectId, version_ids: [version.data.id], label: 'For the client' }).select('id, token').single();
  if (link.error) throw link.error;
  linkId = link.data.id;
  linkToken = link.data.token;
});
afterAll(async () => {
  const db = adminClient();
  const ids = Object.values(reports).filter(Boolean);
  await db.from('audit_logs').delete().in('resource_id', [...ids, scriptId, linkId]);
  await db.from('notifications').delete().eq('user_id', cast.riley.id).eq('type', 'report');
  await db.from('reports').delete().in('id', ids);
  await db.from('projects').delete().eq('id', projectId);
  await db.from('profiles').update({ is_admin: false }).eq('id', casey.id);
  await destroyCast({ ...cast, casey });
});

const ids = async (who: Persona['client']) => ({
  script: (await who.rpc('get_shared_script_id', { p_token: scriptToken })).data ?? null,
  review: (await who.rpc('get_review_link_id', { p_token: linkToken })).data ?? null,
});

describe('resolving a link to what it shows', () => {
  it('answers a signed-in outsider only: not the owner, the crew, a stranger without a session, or a wrong token', async () => {
    expect(await ids(cast.riley.client)).toEqual({ script: scriptId, review: linkId });
    expect(await ids(cast.sam.client)).toEqual({ script: null, review: null });
    expect(await ids(cast.jordan.client)).toEqual({ script: null, review: null });
    expect(await ids(anonClient())).toEqual({ script: null, review: null });
    for (const fn of ['get_shared_script_id', 'get_review_link_id'] as const) {
      expect((await cast.riley.client.rpc(fn, { p_token: '' })).data).toBeNull();
      expect((await cast.riley.client.rpc(fn, { p_token: 'x'.repeat(64) })).data).toBeNull();
    }
  });
});

describe('reporting and closing', () => {
  it('the outsider reports both, and nobody but an admin reads or closes', async () => {
    for (const [kind, target] of [['script', scriptId], ['review', linkId]] as const) {
      const r = await cast.riley.client.from('reports').insert({ kind, target_id: target, reason: 'Stolen work' }).select('id').single();
      expect(r.error).toBeNull();
      reports[kind] = r.data!.id;
    }
    for (const p of [cast.sam, cast.jordan, cast.riley]) {
      expect((await p.client.rpc('admin_reported_item', { p_report: reports.script })).error).not.toBeNull();
      expect((await p.client.rpc('admin_report_target', { p_report: reports.review })).error).not.toBeNull();
      expect((await p.client.rpc('admin_hide_content', { p_kind: 'review', p_target: linkId, p_hidden: true, p_reason: 'x' })).error).not.toBeNull();
    }
  });

  it('the admin reads each, who shared it and that the link is open', async () => {
    expect((await casey.client.rpc('admin_reported_item', { p_report: reports.script })).data?.[0]).toMatchObject({ title: 'Shooting Script', share_token: scriptToken });
    expect((await casey.client.rpc('admin_reported_item', { p_report: reports.review })).data?.[0]).toMatchObject({ title: 'For the client', share_token: linkToken });
    for (const id of [reports.script, reports.review]) {
      expect((await casey.client.rpc('admin_report_target', { p_report: id })).data?.[0]).toMatchObject({ author_id: cast.sam.id, hidden: false });
    }
  });

  it('an admin can still close a script link its owner just switched off', async () => {
    expect((await cast.sam.client.from('scripts').update({ shared: false }).eq('id', scriptId)).error).toBeNull();
    expect((await casey.client.rpc('admin_hide_content', { p_kind: 'script', p_target: scriptId, p_hidden: true, p_reason: 'x' })).error).toBeNull();
    expect((await cast.sam.client.from('scripts').select('share_token').eq('id', scriptId).single()).data?.share_token).toBeNull();
    expect((await cast.sam.client.from('scripts').update({ shared: true, share_token: scriptToken }).eq('id', scriptId)).error).toBeNull();
  });

  it('closing each link stops the public page; the work stays for the crew; the reporter is told', async () => {
    for (const id of [reports.script, reports.review]) {
      expect((await casey.client.rpc('admin_moderate_report', { p_report: id, p_action: 'hide', p_reason: 'Not theirs' })).error).toBeNull();
      expect((await casey.client.rpc('admin_report_target', { p_report: id })).data?.[0]).toMatchObject({ hidden: true });
      expect((await casey.client.rpc('admin_reported_item', { p_report: id })).data?.[0]?.share_token).toBeNull();
    }
    expect((await anonClient().rpc('get_shared_script', { p_token: scriptToken })).data).toEqual([]);
    expect((await anonClient().rpc('get_review', { p_token: linkToken })).data).toBeNull();
    expect((await cast.jordan.client.from('scripts').select('id').eq('id', scriptId)).data).toHaveLength(1);
    const told = ((await cast.riley.client.from('notifications').select('body').eq('type', 'report')).data ?? []).map((n) => n.body).join(' ');
    expect(told).toContain('a shared script');
    expect(told).toContain('a review link');
    // Sharing again makes a new address, and the revoked review link stays revoked.
    const again = await cast.sam.client.from('scripts').select('share_token').eq('id', scriptId).single();
    expect(again.data?.share_token).toBeNull();
    expect((await cast.sam.client.from('review_links').update({ revoked_at: null }).eq('id', linkId)).error).not.toBeNull();
    expect((await casey.client.rpc('admin_hide_content', { p_kind: 'script', p_target: scriptId, p_hidden: false })).error).not.toBeNull();
    expect((await casey.client.rpc('admin_hide_content', { p_kind: 'review', p_target: '00000000-0000-0000-0000-000000000000', p_hidden: true, p_reason: 'x' })).error?.code).toBe('P0002');
  });
});
