import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript, grantCapability } from './support/project';

// Scene and character ids beside the text (3.79, 3.90): each must be in the record's own project, and a job read by anyone
// gives an outsider an id and nothing behind it.
let cast: Cast;
let projectId: string;
let elsewhere: string;
let sceneId: string;
let otherSceneId: string;
let characterId: string;
let otherCharacterId: string;

const one = async (table: 'scenes' | 'characters' | 'jobs' | 'project_beats', row: Record<string, unknown>) => {
  const { data, error } = await adminClient().from(table).insert(row as never).select('id').single();
  if (error) throw error;
  return (data as { id: string }).id;
};

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Ids'));
  await grantCapability(cast, projectId, cast.jordan.id, 'script.write');
  ({ projectId: elsewhere } = await createCrewedProject(cast, 'Elsewhere'));
  await grantCapability(cast, elsewhere, cast.jordan.id, 'script.write');
  sceneId = await one('scenes', { project_id: projectId, scene_number: 1, title: 'KITCHEN' });
  otherSceneId = await one('scenes', { project_id: elsewhere, scene_number: 1, title: 'DOCK' });
  characterId = await one('characters', { project_id: projectId, name: 'MAYA' });
  otherCharacterId = await one('characters', { project_id: elsewhere, name: 'ELI' });
});
afterAll(async () => { await destroyCast(cast); });

describe('a scene or character id is in the record’s own project', () => {
  it('a beat links its project’s scene and refuses another’s', async () => {
    const add = (linked: string) => cast.sam.client.from('project_beats').insert({ project_id: projectId, linked_scene_id: linked }).select('id');
    expect((await add(sceneId)).error).toBeNull();
    expect((await add(otherSceneId)).error?.code).toBe('23503');
  });

  it('a job links its project’s character, and refuses another’s or a job with no project', async () => {
    const post = (project_id: string | null, character_id: string) => cast.sam.client.from('jobs')
      .insert({ created_by: cast.sam.id, project_id, title: 'MAYA', role: 'Actor', character_id }).select('id');
    expect((await post(projectId, characterId)).error).toBeNull();
    expect((await post(projectId, otherCharacterId)).error?.code).toBe('23503');
    expect((await post(null, characterId)).error?.code).toBe('23514');
  });

  it('an outsider reading an open job sees the id and nothing behind it', async () => {
    const id = await one('jobs', { created_by: cast.sam.id, project_id: projectId, title: 'Open call', role: 'Actor', character_id: characterId });
    for (const client of [cast.riley.client, anonClient()]) {
      expect((await client.from('jobs').select('character_id').eq('id', id)).data).toEqual([{ character_id: characterId }]);
      expect((await client.from('characters').select('name').eq('id', characterId)).data ?? []).toEqual([]);
    }
  });

  it('deleting the scene clears the link and keeps the beat', async () => {
    const gone = await one('scenes', { project_id: projectId, scene_number: 9, title: 'CUT' });
    const beat = await one('project_beats', { project_id: projectId, linked_scene_id: gone, scene_number: '9' });
    await adminClient().from('scenes').delete().eq('id', gone);
    const { data } = await adminClient().from('project_beats').select('linked_scene_id, scene_number').eq('id', beat).single();
    expect(data).toEqual({ linked_scene_id: null, scene_number: '9' });
  });

  it('crew link an arc to their project’s scene, and another project’s is refused', async () => {
    const script_id = await createScript(cast, projectId);
    const { data: who } = await adminClient().from('script_characters')
      .insert({ script_id, name: 'MAYA' } as never).select('id').single();
    const add = (scene_id: string) => cast.jordan.client.from('character_arcs')
      .insert({ project_id: projectId, character_id: (who as { id: string }).id, label: 'turn', scene_id, created_by: cast.jordan.id }).select('id');
    expect((await add(sceneId)).error).toBeNull();
    expect((await add(otherSceneId)).error?.code).toBe('23503');
  });

  it('editing the text away from the linked row drops the link; naming it again does not undo that', async () => {
    const beat = await one('project_beats', { project_id: projectId, linked_scene_id: sceneId, scene_number: '1' });
    const edit = async (scene_number: string) => (await cast.sam.client.from('project_beats')
      .update({ scene_number }).eq('id', beat).select('linked_scene_id').single()).data?.linked_scene_id;
    expect(await edit(' 1 ')).toBe(sceneId);
    expect(await edit('7')).toBeNull();

    const job = await one('jobs', { created_by: cast.sam.id, project_id: projectId, title: 'MAYA', role: 'Actor', character_name: 'MAYA', character_id: characterId });
    const rename = async (character_name: string) => (await cast.sam.client.from('jobs')
      .update({ character_name }).eq('id', job).select('character_id').single()).data?.character_id;
    expect(await rename('maya')).toBe(characterId);
    expect(await rename('ELI')).toBeNull();
  });
});
