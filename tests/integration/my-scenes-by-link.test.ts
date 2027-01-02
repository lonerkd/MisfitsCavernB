import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, addSceneWithCast } from './support/project';

const holder = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/lib/supabase/client', () => ({ get supabase() { return holder.client; } }));

import { getMyScenes } from '@/lib/supabase/today';

// A performer's scenes are placed on a day by the day's record (shoot_day_id), not by the number a scene carries.
let cast: Cast;
let projectId: string;
let linked: string;
let numberOnly: string;
const future = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'My scenes by link'));
  const sam = cast.sam.client;
  await sam.from('character_castings').insert({ project_id: projectId, character_name: 'MAYA', crew_user_id: cast.jordan.id, created_by: cast.sam.id });
  await addSceneWithCast(sam, projectId, { scene_number: 1, title: 'Scene 1', heading: 'INT. KITCHEN - DAY', shoot_day: 1 }, ['MAYA']);
  await addSceneWithCast(sam, projectId, { scene_number: 2, title: 'Scene 2', heading: 'INT. GARDEN - DAY', shoot_day: 1 }, ['MAYA']);
  expect((await sam.from('call_sheets').insert({ project_id: projectId, shoot_day: 1, shoot_date: future, general_call: '07:00' })).error).toBeNull();
  const scenes = (await sam.from('scenes').select('id, scene_number').eq('project_id', projectId).order('scene_number')).data!;
  linked = scenes[0].id;
  numberOnly = scenes[1].id;
  // Scene 2 still says day 1 in its number, but its link to the day's record is cut.
  expect((await sam.from('scenes').update({ shoot_day_id: null }).eq('id', numberOnly)).error).toBeNull();
  holder.client = cast.jordan.client;
});
afterAll(async () => { await destroyCast(cast); });

describe('getMyScenes', () => {
  it('dates a scene by its linked day, and leaves a scene that only carries the number undated', async () => {
    const mine = (await getMyScenes(cast.jordan.id, new Date().toISOString().slice(0, 10))).find((m) => m.project_id === projectId)!;
    const when = new Map(mine.work.scenes.map((s) => [s.id, s.when]));
    expect(when.get(linked)).toBeTruthy();
    expect(when.get(numberOnly) ?? null).toBeNull();
  });
});
