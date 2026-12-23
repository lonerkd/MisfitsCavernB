import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// An omitted scene (cut from a locked script, kept for its number) is outside the phase and Guide counts:
// project_progress.scenes and project_state.graph.scenes skip it. Owner and crew read the counts; an outsider reads null.
let cast: Cast;
let projectId: string;
let scriptId: string;
const ids = { a: crypto.randomUUID(), b: crypto.randomUUID() };
const sync = (base: string[], scenes: Array<{ id: string; heading: string; scene_label?: string | null }>) =>
  cast.sam.client.rpc('sync_script_scenes', { p_script_id: scriptId, p_base_ids: base, p_scenes: scenes });
const counts = async (client: Cast['sam']['client']) => {
  const p = await client.rpc('project_progress', { p_project: projectId });
  const s = await client.rpc('project_state', { p_project: projectId });
  return { progress: (p.data as { scenes: number } | null)?.scenes ?? null, graph: (s.data as { graph: { scenes: number } } | null)?.graph.scenes ?? null };
};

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

  it('an outsider reads nothing', async () => {
    expect(await counts(cast.riley.client)).toEqual({ progress: null, graph: null });
  });
});
