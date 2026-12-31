import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript, grantCapability } from './support/project';
import { createStudioApi } from '@/lib/studio/api';
import { parseScript } from '@/lib/scriptos/parser';

const holder = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/lib/supabase/client', () => ({ get supabase() { return holder.client; } }));
vi.mock('@/lib/studio', async () => {
  const { createStudioApi: make } = await import('@/lib/studio/api');
  return { get studio() { return make(holder.client as never); } };
});

import { renameLocationRecord } from '@/lib/film/rename-location';
import { renamePlaceInOtherScripts } from '@/lib/film/rename-in-other-scripts';

// A project with two scripts that both play in the kitchen: renaming the place from one must not come back from the other.
let cast: Cast;
let projectId: string;

beforeAll(async () => {
  cast = await createCast();
  holder.client = cast.sam.client;
  ({ projectId } = await createCrewedProject(cast, 'Place rename across scripts'));
  await grantCapability(cast, projectId, cast.jordan.id, 'script.write');
});
afterAll(async () => { await destroyCast(cast); });

const text = (time: string) => `INT. KITCHEN - ${time}\n\nQuiet.\n`;
const sync = (id: string, script: string) => createStudioApi(cast.sam.client).syncScriptScenes(id, parseScript(script, 'screenplay').scenes);
const places = async () => ((await cast.sam.client.from('project_locations').select('name').eq('project_id', projectId)).data ?? []).map((r) => r.name).sort();

describe('renaming a place in a project with more than one script', () => {
  it('stays renamed after the other script is synced again', async () => {
    const open = await createScript(cast, projectId, text('DAY'));
    const other = await createScript(cast, projectId, text('NIGHT'));
    await sync(open, text('DAY'));
    await sync(other, text('NIGHT'));
    expect(await places()).toEqual(['KITCHEN']);

    // An outsider's attempt finds no script; the crew member's reaches the other one.
    holder.client = cast.riley.client;
    expect(await renamePlaceInOtherScripts(projectId, open, 'KITCHEN', 'X')).toEqual({ renamed: 0, failed: [] });
    holder.client = cast.jordan.client;
    expect(await renameLocationRecord(projectId, 'KITCHEN', 'DINER')).toMatchObject({ change: { action: 'rename' } });
    expect(await renamePlaceInOtherScripts(projectId, open, 'KITCHEN', 'DINER')).toEqual({ renamed: 1, failed: [] });

    // What the Studio does when the other script is selected, after a scene is added to it: sync the scenes from its stored text.
    const stored = (await cast.sam.client.from('scripts').select('content').eq('id', other).single()).data!.content!;
    expect(stored).toContain('INT. DINER - NIGHT');
    await sync(other, `${stored}\nINT. DINER - LATER\n\nStill quiet.\n`);
    expect(await places()).toEqual(['DINER']);
  });
});
