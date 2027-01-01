import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Json } from '@/lib/supabase/database.types';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, createScript } from './support/project';

// scenes.years and scenes.story_layer: what the reader found in a heading, written by sync_script_scenes from the plan's
// optional keys. The scenes row policies decide who reads them (owner and crew yes, outsider no).
let cast: Cast;
let projectId: string;
let scriptId: string;
const a = crypto.randomUUID();
const b = crypto.randomUUID();

const sync = (base: string[], scenes: Array<Record<string, Json>>) =>
  cast.sam.client.rpc('sync_script_scenes', { p_script_id: scriptId, p_base_ids: base, p_scenes: scenes });
const read = async (client: Cast['sam']['client']) =>
  (await client.from('scenes').select('id, years, story_layer').eq('script_id', scriptId).is('removed_at', null).order('ordinal')).data ?? [];

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Years'));
  scriptId = await createScript(cast, projectId, 'INT. A - DAY\n');
  await cast.sam.client.from('scenes').delete().eq('script_id', scriptId);
});
afterAll(async () => { await destroyCast(cast); });

describe('scene years and story layer', () => {
  it('stores the years and the layer the plan carries, and null when it carries none', async () => {
    const { error } = await sync([], [
      { id: a, heading: 'INT. HOUSE - 1964', years: [1964, 1962], story_layer: 'FLASHBACK' },
      { id: b, heading: 'INT. HOUSE - NOW' },
    ]);
    expect(error).toBeNull();
    expect(await read(cast.sam.client)).toMatchObject([
      { id: a, years: [1964, 1962], story_layer: 'FLASHBACK' },
      { id: b, years: null, story_layer: null },
    ]);
  });

  it('a later sync replaces them', async () => {
    const { error } = await sync([a, b], [{ id: a, heading: 'INT. HOUSE - 1964' }, { id: b, heading: 'INT. HOUSE - NOW', years: [2024] }]);
    expect(error).toBeNull();
    expect(await read(cast.sam.client)).toMatchObject([{ years: null, story_layer: null }, { years: [2024] }]);
  });

  it('crew read them; an outsider sees nothing; the database refuses a layer over 60 characters', async () => {
    expect((await read(cast.jordan.client)).length).toBe(2);
    expect(await read(cast.riley.client)).toEqual([]);
    const long = await cast.sam.client.from('scenes').update({ story_layer: 'x'.repeat(61) }).eq('id', a);
    expect(long.error).not.toBeNull();
  });
});
