import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// BACKLOG 3.52: a format can ask for named crew roles (project_formats.required_roles, edited by admins only); project_progress counts how many
// a confirmed crew member holds (by role or craft, case ignored) and names the ones still open. Sam owns, Jordan is crew, Riley is an outsider.
let cast: Cast;
let projectId: string;
const progress = async () =>
  ((await cast.sam.client.rpc('project_progress', { p_project: projectId })).data ?? {}) as Record<string, unknown>;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Crew roles'));
  await adminClient().from('projects').update({ project_type: 'Feature' }).eq('id', projectId);
});
afterAll(async () => { await destroyCast(cast); });

describe('required crew roles', () => {
  it('a feature asks for a director, a producer and a first AD, and a format with none asks for nothing', async () => {
    const p = await progress();
    expect(p.crew_roles_required).toBe(3);
    expect(p.crew_roles_missing).toEqual(['Director', 'Producer', 'First assistant director']);
    await adminClient().from('projects').update({ project_type: 'Podcast' }).eq('id', projectId);
    const none = await progress();
    expect(none.crew_roles_required).toBe(0);
    expect(none.crew_roles_filled).toBe(0);
    expect(none.crew_roles_missing).toEqual([]);
    await adminClient().from('projects').update({ project_type: 'Feature' }).eq('id', projectId);
  });

  it('a confirmed person fills a role by craft; an invitation does not', async () => {
    const admin = adminClient();
    await admin.from('project_crew').update({ craft: 'Director' }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
    let p = await progress();
    expect(p.crew_roles_filled).toBe(1);
    expect(p.crew_roles_missing).toEqual(['Producer', 'First assistant director']);
    await admin.from('project_crew').insert({ project_id: projectId, user_id: cast.riley.id, role: 'viewer', craft: 'First assistant director', status: 'pending' });
    p = await progress();
    expect(p.crew_roles_filled).toBe(1);
    await admin.from('project_crew').update({ status: 'confirmed' }).eq('project_id', projectId).eq('user_id', cast.riley.id);
    p = await progress();
    expect(p.crew_roles_filled).toBe(2);
    expect(p.crew_roles_missing).toEqual(['Producer']);
  });

  it('only an admin changes what a format asks for: the owner and crew are refused, an outsider reads nothing of the project', async () => {
    for (const who of ['sam', 'jordan'] as const) {
      const r = await cast[who].client.from('project_formats').update({ required_roles: [] }).eq('name', 'Feature').select('name');
      expect(r.data ?? []).toHaveLength(0);
    }
    const kept = await adminClient().from('project_formats').select('required_roles').eq('name', 'Feature').single();
    expect(kept.data?.required_roles).toEqual(['Director', 'Producer', 'First assistant director']);
    await adminClient().from('project_crew').delete().eq('project_id', projectId).eq('user_id', cast.riley.id);
    const riley = await cast.riley.client.rpc('project_progress', { p_project: projectId });
    expect(riley.data ?? null).toBeNull();
  });
});
