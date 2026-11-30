import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, setCraft } from './support/project';

// A sent call sheet fixes its day's number (owner decision, 2026-11-29): for the owner and crew alike. Before it is sent
// the number can change; the date and what shoots that day still can afterwards. Riley (outsider) changes nothing.
let cast: Cast;
let projectId: string;
let sheetId: string;
let dayId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Frozen Days')); await setCraft(projectId, cast.jordan.id, 'Second assistant director');
  sheetId = (await cast.sam.client.from('call_sheets').insert({ project_id: projectId, shoot_day: 1, shoot_date: '2026-12-03' }).select('id').single()).data!.id;
  dayId = (await cast.sam.client.from('shoot_days').select('id').eq('project_id', projectId).eq('day_number', 1).single()).data!.id;
});
afterAll(async () => { await destroyCast(cast); });

describe('shoot day numbers', () => {
  it('can change before the call sheet is sent', async () => {
    expect((await cast.sam.client.from('call_sheets').update({ shoot_day: 7 }).eq('id', sheetId)).error).toBeNull();
    expect((await cast.sam.client.from('call_sheets').update({ shoot_day: 1 }).eq('id', sheetId)).error).toBeNull();
    const spare = (await cast.sam.client.from('shoot_days').select('id').eq('project_id', projectId).eq('day_number', 7).single()).data!.id;
    expect((await cast.sam.client.from('shoot_days').update({ day_number: 8 }).eq('id', spare)).error).toBeNull();
  });

  it('are fixed once it is sent, for the owner and the crew', async () => {
    expect((await cast.sam.client.rpc('issue_call_sheet', { p_sheet: sheetId })).error).toBeNull();
    const sheet = await cast.sam.client.from('call_sheets').update({ shoot_day: 4 }).eq('id', sheetId);
    expect(sheet.error?.message).toMatch(/Day 1 has a sent call sheet/);
    const day = await cast.sam.client.from('shoot_days').update({ day_number: 4 }).eq('id', dayId);
    expect(day.error?.message).toMatch(/Day 1 has a sent call sheet/);
    const crew = await cast.jordan.client.from('shoot_days').update({ day_number: 5 }).eq('id', dayId);
    expect(crew.error?.message).toMatch(/Day 1 has a sent call sheet/);
    await cast.riley.client.from('shoot_days').update({ day_number: 6 }).eq('id', dayId);
    expect((await cast.sam.client.from('shoot_days').select('day_number').eq('id', dayId).single()).data?.day_number).toBe(1);
    expect((await cast.sam.client.from('call_sheets').select('shoot_day').eq('id', sheetId).single()).data?.shoot_day).toBe(1);
  });

  it('leave the date and the schedule editable', async () => {
    const sceneId = (await cast.sam.client.from('scenes').insert({ project_id: projectId, scene_number: 1, title: 'Opening', shoot_day: 1 }).select('id').single()).data!.id;
    for (const shoot_day of [2, 1]) expect((await cast.sam.client.from('scenes').update({ shoot_day }).eq('id', sceneId).select('shoot_day').single()).data?.shoot_day).toBe(shoot_day);
    expect((await cast.sam.client.from('shoot_days').update({ shoot_date: '2026-12-04' }).eq('id', dayId)).error).toBeNull();
    expect((await cast.sam.client.from('call_sheets').upsert({ project_id: projectId, shoot_day: 1, notes: 'Gate B' }, { onConflict: 'project_id,shoot_day' })).error).toBeNull();
  });

  it('do not stop the project being deleted', async () => {
    expect((await cast.sam.client.from('projects').delete().eq('id', projectId)).error).toBeNull();
    expect((await cast.sam.client.from('shoot_days').select('id').eq('project_id', projectId)).data).toEqual([]);
  });
});
