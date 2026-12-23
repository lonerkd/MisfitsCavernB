import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// An omitted scene (cut from a locked script, kept for its number) is outside the phase and Guide counts:
// project_progress.scenes and project_state.graph.scenes skip it. Owner and crew read the counts; an outsider reads null.
let cast: Cast;
let projectId: string;
let scriptId: string;
const ids = { a: crypto.randomUUID(), b: crypto.randomUUID(), c: crypto.randomUUID() };
const sync = (base: string[], scenes: Array<{ id: string; heading: string; location?: string; time_of_day?: string; scene_label?: string | null }>) =>
  cast.sam.client.rpc('sync_script_scenes', { p_script_id: scriptId, p_base_ids: base, p_scenes: scenes });
const counts = async (client: Cast['sam']['client']) => {
  const p = await client.rpc('project_progress', { p_project: projectId });
  const s = await client.rpc('project_state', { p_project: projectId });
  return { progress: (p.data as { scenes: number } | null)?.scenes ?? null, graph: (s.data as { graph: { scenes: number } } | null)?.graph.scenes ?? null };
};

const context = async (client: Cast['sam']['client']) => (await client.rpc('project_context', { p_project: projectId })).data;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Omitted counts'));
  scriptId = await createScript(cast, projectId, 'INT. A - DAY\n');
  await cast.sam.client.from('scenes').delete().eq('script_id', scriptId);
});
afterAll(async () => { await destroyCast(cast); });

describe('omitted scenes in the counts', () => {
  it('counts both numbered scenes while both are in the script', async () => {
    const { error } = await sync([], [{ id: ids.a, heading: 'INT. A - DAY', scene_label: '1' }, { id: ids.b, heading: 'INT. B - DAY', scene_label: '2' }]);
    expect(error).toBeNull();
    expect(await counts(cast.sam.client)).toEqual({ progress: 2, graph: 2 });
  });

  it('stops counting a scene once it is cut and omitted (owner and crew)', async () => {
    const { error } = await sync([ids.a, ids.b], [{ id: ids.a, heading: 'INT. A - DAY', scene_label: '1' }]);
    expect(error).toBeNull();
    expect(await counts(cast.sam.client)).toEqual({ progress: 1, graph: 1 });
    expect(await counts(cast.jordan.client)).toEqual({ progress: 1, graph: 1 });
  });

  // The Brief reads project_context: a cut scene is not an exterior, a location or a scene there either.
  it('leaves the omitted scene out of what the Brief knows (owner and crew)', async () => {
    const synced = await sync([ids.a], [
      { id: ids.a, heading: 'INT. A - DAY', scene_label: '1' },
      { id: ids.c, heading: 'EXT. ROOF - NIGHT', location: 'ROOF', time_of_day: 'NIGHT', scene_label: '3' },
    ]);
    expect(synced.error).toBeNull();
    const media = await cast.sam.client.from('media')
      .insert({ project_id: projectId, created_by: cast.sam.id, title: 'Roof ref', external_url: 'https://example.com/roof.jpg', kind: 'image' }).select('id').single();
    expect(media.error).toBeNull();
    const linked = await cast.sam.client.from('scene_media').insert({ scene_id: ids.c, media_id: media.data!.id, project_id: projectId });
    expect(linked.error).toBeNull();
    expect(await context(cast.sam.client)).toMatchObject({ scenes: 2, exteriors: 1, night_exteriors: 1, locations: 1, scenes_with_refs: 1 });
    const cut = await sync([ids.a, ids.c], [{ id: ids.a, heading: 'INT. A - DAY', scene_label: '1' }]);
    expect(cut.error).toBeNull();
    const after = { scenes: 1, exteriors: 0, night_exteriors: 0, locations: 0, scenes_with_refs: 0 };
    expect(await context(cast.sam.client)).toMatchObject(after);
    expect(await context(cast.jordan.client)).toMatchObject(after);
    const rows = await cast.sam.client.from('scenes').select('omitted').eq('id', ids.c).single();
    expect(rows.data?.omitted).toBe(true);
  });

  it('an outsider reads nothing', async () => {
    expect(await context(cast.riley.client)).toBeNull();
    expect(await counts(cast.riley.client)).toEqual({ progress: null, graph: null });
  });
});
