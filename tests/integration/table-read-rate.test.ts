import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, anonClient, type Cast } from './support/personas';

// The table read's pace and bookmarks (migration 20261227040000): ui_prefs.read_rate is private to its owner and bounded;
// script_metadata.read_bookmarks is kept with the script for every member (owner ✅, crew ✅, outsider ❌).
let cast: Cast;
let scriptId: string;
beforeAll(async () => {
  cast = await createCast();
  const project = await cast.sam.client.from('projects').insert({ title: 'Table Read', creator_id: cast.sam.id }).select('id').single();
  if (project.error) throw project.error;
  const crew = await cast.sam.client.from('project_crew').insert({ project_id: project.data.id, user_id: cast.jordan.id, craft: 'Writer', status: 'confirmed' });
  if (crew.error) throw crew.error;
  const script = await cast.sam.client.from('scripts')
    .insert({ title: 'Read', content: 'INT. CAVE - NIGHT', created_by: cast.sam.id, last_edited_by: cast.sam.id, project_id: project.data.id, status: 'draft' })
    .select('id').single();
  if (script.error) throw script.error;
  scriptId = script.data.id;
});
afterAll(async () => { await destroyCast(cast); });

const set = (who: Cast['sam'], patch: Record<string, unknown>) => who.client.rpc('set_my_ui_prefs', { p_patch: patch as never });

describe('ui_prefs.read_rate', () => {
  it('keeps a speed from 0.5 to 2 and reads it back, for its owner only', async () => {
    expect((await set(cast.sam, { read_rate: 1.25 })).error).toBeNull();
    expect((await cast.sam.client.rpc('get_my_ui_prefs')).data).toMatchObject({ read_rate: 1.25 });
    expect((await cast.jordan.client.rpc('get_my_ui_prefs')).data).not.toMatchObject({ read_rate: 1.25 });
  });
  it('refuses a speed outside the range or not a number, and a signed-out request', async () => {
    for (const bad of [0.4, 2.1, '1', null, true]) expect((await set(cast.sam, { read_rate: bad })).error, String(bad)).not.toBeNull();
    expect((await anonClient().rpc('set_my_ui_prefs', { p_patch: { read_rate: 1 } as never })).error).not.toBeNull();
  });
});

describe('script_metadata.read_bookmarks', () => {
  it('the owner keeps bookmarks and a co-writer reads and changes them', async () => {
    const mark = [{ line: 0, label: 'The cave' }];
    expect((await cast.sam.client.from('script_metadata').upsert({ script_id: scriptId, read_bookmarks: mark }, { onConflict: 'script_id' })).error).toBeNull();
    expect((await cast.jordan.client.from('script_metadata').select('read_bookmarks').eq('script_id', scriptId).single()).data?.read_bookmarks).toEqual(mark);
    const more = [...mark, { line: 4, label: 'The door' }];
    expect((await cast.jordan.client.from('script_metadata').upsert({ script_id: scriptId, read_bookmarks: more }, { onConflict: 'script_id' })).error).toBeNull();
    expect((await cast.sam.client.from('script_metadata').select('read_bookmarks').eq('script_id', scriptId).single()).data?.read_bookmarks).toEqual(more);
  });
  it('an outsider reads and writes nothing', async () => {
    expect((await cast.riley.client.from('script_metadata').select('read_bookmarks').eq('script_id', scriptId)).data).toEqual([]);
    await cast.riley.client.from('script_metadata').update({ read_bookmarks: [] }).eq('script_id', scriptId);
    expect((await cast.sam.client.from('script_metadata').select('read_bookmarks').eq('script_id', scriptId).single()).data?.read_bookmarks).toHaveLength(2);
  });
  it('keeps the shape: a short list', async () => {
    expect((await cast.sam.client.from('script_metadata').update({ read_bookmarks: { a: 1 } }).eq('script_id', scriptId)).error).not.toBeNull();
    const tooMany = Array.from({ length: 51 }, (_, i) => ({ line: i, label: 'x' }));
    expect((await cast.sam.client.from('script_metadata').update({ read_bookmarks: tooMany }).eq('script_id', scriptId)).error).not.toBeNull();
  });
});
