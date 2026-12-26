import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';
import { createStudioApi } from '@/lib/studio/api';
import { parseScript } from '@/lib/scriptos/parser';

const holder = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/lib/supabase/client', () => ({ get supabase() { return holder.client; } }));

import { lookDay } from '@/lib/today/looks';
import { getDirectorDay, getLookDay } from '@/lib/supabase/today';

// The director's day finds its scenes and call sheet by the day's record (shoot_day_id), not by the number they carry.
let cast: Cast;
let projectId: string;
const text = 'INT. KITCHEN - DAY\n\nQuiet.\n\nINT. GARDEN - DAY\n\nBirds.\n';
const future = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);

beforeAll(async () => {
  cast = await createCast();
  holder.client = cast.sam.client;
  ({ projectId } = await createCrewedProject(cast, 'Director day by link'));
  const id = await createScript(cast, projectId, text);
  await createStudioApi(cast.sam.client).syncScriptScenes(id, parseScript(text, 'screenplay').scenes);
});
afterAll(async () => { await destroyCast(cast); });

describe('getDirectorDay', () => {
  it('lists the scenes linked to the next dated day, and not a scene that only carries its number', async () => {
    const c = cast.sam.client;
    const scenes = (await c.from('scenes').select('id, scene_number').eq('project_id', projectId).order('scene_number')).data!;
    expect((await c.from('scenes').update({ shoot_day: 1 }).eq('id', scenes[0].id)).error).toBeNull();
    expect((await c.from('shoot_days').update({ shoot_date: future }).eq('project_id', projectId).eq('day_number', 1)).error).toBeNull();
    // A scene whose number says day 1 but whose link was cut (the number alone must not place it on the day).
    expect((await c.from('scenes').update({ shoot_day: 1 }).eq('id', scenes[1].id)).error).toBeNull();
    expect((await c.from('scenes').update({ shoot_day_id: null }).eq('id', scenes[1].id)).error).toBeNull();
    const glance = await getDirectorDay(projectId, new Date().toISOString().slice(0, 10));
    expect(glance?.day).toEqual({ day_number: 1, shoot_date: future });
    expect(glance?.scenes.map((s) => s.id)).toEqual([scenes[0].id]);
  });
});


describe('getLookDay', () => {
  it('places a scene on the day by its link, not by the number it carries', async () => {
    const c = cast.sam.client;
    const scenes = (await c.from('scenes').select('id, scene_number').eq('project_id', projectId).order('scene_number')).data!;
    // scene 2 carries number 1 but is linked to no day; scene 1 stays linked to day 1. Add a second day and link scene 2 there.
    expect((await c.from('shoot_days').insert({ project_id: projectId, day_number: 2 })).error).toBeNull();
    const d2 = (await c.from('shoot_days').select('id').eq('project_id', projectId).eq('day_number', 2).single()).data!;
    expect((await c.from('scenes').update({ shoot_day_id: d2.id }).eq('id', scenes[1].id)).error).toBeNull();
    const input = await getLookDay(projectId, new Date().toISOString().slice(0, 10));
    expect(input?.day.day_number).toBe(1);
    const on = input!.scenes.filter((s) => s.shoot_day === 1).map((s) => s.id);
    expect(on).toEqual([scenes[0].id]);
    expect(lookDay(input!).scenes.map((s: { id: string }) => s.id)).not.toContain(scenes[1].id);
  });
});
