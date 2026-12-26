import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';
import { createStudioApi } from '@/lib/studio/api';
import { parseScript } from '@/lib/scriptos/parser';

const holder = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/lib/supabase/client', () => ({ get supabase() { return holder.client; } }));
vi.mock('@/lib/studio', async () => {
  const { createStudioApi: make } = await import('@/lib/studio/api');
  return { get studio() { return make(holder.client as never); } };
});

// A location renamed on the Locations screen leaves the headings on the old name; syncing a changed scene under it must still work.
let cast: Cast;
let projectId: string;
beforeAll(async () => {
  cast = await createCast();
  holder.client = cast.sam.client;
  ({ projectId } = await createCrewedProject(cast, 'Place rename then sync'));
});
afterAll(async () => { await destroyCast(cast); });

const text = (first: string) => `INT. KITCHEN - ${first}\n\nQuiet.\n\nINT. KITCHEN - NIGHT\n\nStill.\n\nINT. GARDEN - DAY\n\nBirds.\n`;
const sync = (id: string, script: string) => createStudioApi(cast.sam.client).syncScriptScenes(id, parseScript(script, 'screenplay').scenes);

describe('syncing a script after its place was renamed on the Locations screen', () => {
  it('succeeds when a scene under the old name changed', async () => {
    const id = await createScript(cast, projectId, text('DAY'));
    await sync(id, text('DAY'));
    const place = (await cast.sam.client.from('project_locations').select('id').eq('project_id', projectId).eq('name', 'KITCHEN').single()).data!;
    await createStudioApi(cast.sam.client).renameLocation(place.id, 'DINER');
    await expect(sync(id, text('MORNING'))).resolves.not.toThrow();
    const names = ((await cast.sam.client.from('project_locations').select('name').eq('project_id', projectId)).data ?? []).map((r) => r.name).sort();
    expect(names).toContain('DINER');
  });
});
