import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, createCast, destroyCast, type Cast } from './support/personas';

// 3.58 A2: an admin sees a member's suspension state and projects through one RPC; nobody else can call it.
let cast: Cast;
let projectId = '';

beforeAll(async () => {
  cast = await createCast();
  await adminClient().from('profiles').update({ is_admin: true }).eq('id', cast.riley.id);
  const { data } = await adminClient().from('projects').insert({ title: 'Overview probe', creator_id: cast.sam.id }).select('id').single();
  projectId = data?.id ?? '';
});
afterAll(async () => {
  if (projectId) await adminClient().from('projects').delete().eq('id', projectId);
  await adminClient().from('profiles').update({ is_admin: false }).eq('id', cast.riley.id);
  await destroyCast(cast);
});

describe('admin_member_overview', () => {
  it('returns the member’s projects and suspension state to an admin', async () => {
    const { data, error } = await cast.riley.client.rpc('admin_member_overview', { p_user: cast.sam.id });
    expect(error).toBeNull();
    const o = data as { suspended_at: string | null; projects: Array<{ id: string; relation: string }> };
    expect(o.suspended_at).toBeNull();
    expect(o.projects.some((p) => p.id === projectId && p.relation === 'owner')).toBe(true);
  });

  it('refuses a member who is not an admin, and an unknown user', async () => {
    const denied = await cast.jordan.client.rpc('admin_member_overview', { p_user: cast.sam.id });
    expect(denied.error).not.toBeNull();
    const none = await cast.riley.client.rpc('admin_member_overview', { p_user: '00000000-0000-0000-0000-000000000000' });
    expect(none.error).not.toBeNull();
  });
});
