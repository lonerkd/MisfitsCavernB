import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, addSceneWithCast } from './support/project';
import { createStudioApi } from '@/lib/studio/api';

const holder = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/lib/supabase/client', () => ({ get supabase() { return holder.client; } }));

import { getOwnerData, getUnackedSheets } from '@/lib/supabase/today';

// The owner's Today finds a day's call sheet by the day's record (shoot_day_id) on a real database.
let cast: Cast;
let projectId: string;
const future = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
const today = new Date().toISOString().slice(0, 10);

beforeAll(async () => {
  cast = await createCast();
  holder.client = cast.sam.client;
  ({ projectId } = await createCrewedProject(cast, 'Owner unacked by link'));
  const sam = cast.sam.client;
  await addSceneWithCast(sam, projectId, { scene_number: 1, title: 'Scene 1', heading: 'INT. KITCHEN - DAY', shoot_day: 1 }, ['MAYA']);
  const sheet = (await sam.from('call_sheets').insert({ project_id: projectId, shoot_day: 1, general_call: '07:00' }).select('id').single()).data!.id;
  expect((await sam.from('shoot_days').update({ shoot_date: future }).eq('project_id', projectId).eq('day_number', 1)).error).toBeNull();
  await createStudioApi(sam).issueCallSheet(sheet);
});
afterAll(async () => { await destroyCast(cast); });

describe('the owner reads sheets by the day record', () => {
  it('counts an issued sheet on its dated day as waiting on the crew', async () => {
    const rows = await getUnackedSheets([projectId], today);
    expect(rows.map((r) => ({ shoot_day: r.shoot_day, date: r.date }))).toEqual([{ shoot_day: 1, date: future }]);
  });
  it('shows that day as issued in the owner data', async () => {
    const data = await getOwnerData([projectId], today);
    const day = data.sheets.find((s) => s.project_id === projectId && s.shoot_day === 1)!;
    expect(day.shoot_date).toBe(future);
    expect(day.issued_at).toBeTruthy();
    expect(day.shoot_day_id).toBeTruthy();
  });
});
