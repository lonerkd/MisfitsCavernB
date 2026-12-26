import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';
import { createStudioApi } from '@/lib/studio/api';
import { parseScript } from '@/lib/scriptos/parser';

const holder = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/lib/supabase/client', () => ({ get supabase() { return holder.client; } }));

import { addBeat, updateBeat } from '@/lib/characters/arcs';

// A character's arc beat that names a scene links the scene's id, follows an edit of the text, and drops it for a name that fits no scene.
let cast: Cast;
let projectId: string;
let characterId: string;
let sceneId: string;
let scriptId: string;
const text = 'INT. KITCHEN - DAY\n\nQuiet.\n\nINT. GARDEN - DAY\n\nBirds.\n';

beforeAll(async () => {
  cast = await createCast();
  holder.client = cast.sam.client;
  ({ projectId } = await createCrewedProject(cast, 'Arc scene id'));
  const id = await createScript(cast, projectId, text);
  scriptId = id;
  await createStudioApi(cast.sam.client).syncScriptScenes(id, parseScript(text, 'screenplay').scenes);
  const c = cast.sam.client;
  sceneId = (await c.from('scenes').select('id').eq('project_id', projectId).eq('scene_number', 2).single()).data!.id;
  const ch = await c.from('script_characters').insert({ script_id: scriptId, name: 'ANNA' }).select('id').single();
  expect(ch.error).toBeNull();
  characterId = ch.data!.id;
});
afterAll(async () => { await destroyCast(cast); });

describe('arc beats link their scene', () => {
  it('writes scene_id for a reference that names one scene, and clears it for one that names none', async () => {
    const beat = await addBeat({ projectId, characterId, userId: cast.sam.id, label: 'The turn', sceneRef: '2', position: 0 });
    expect(beat.scene_id).toBe(sceneId);
    const moved = await updateBeat(beat.id, { sceneRef: '99' });
    expect(moved.scene_id).toBeNull();
    expect(moved.scene_ref).toBe('99');
    const back = await updateBeat(beat.id, { sceneRef: '2' });
    expect(back.scene_id).toBe(sceneId);
  });
});
