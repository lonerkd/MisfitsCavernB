import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject, grantCapability } from './support/project';

// The deep brain, B8 continued: line overrides (shared with the project) and per-writer memory (private).
// Sam owns, Jordan is crew, Riley is outside.
let cast: Cast;
let projectId: string;
let otherProjectId: string;
let scriptId: string;
let otherScriptId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Overrides'));
  await grantCapability(cast, projectId, cast.jordan.id, 'script.write');
  ({ projectId: otherProjectId } = await createCrewedProject(cast, 'Another film'));
  await grantCapability(cast, otherProjectId, cast.jordan.id, 'script.write');
  scriptId = (await cast.sam.client.from('scripts').insert({ title: 'S', content: 'x', project_id: projectId, created_by: cast.sam.id, last_edited_by: cast.sam.id }).select('id').single()).data!.id;
  otherScriptId = (await cast.sam.client.from('scripts').insert({ title: 'T', content: 'y', project_id: otherProjectId, created_by: cast.sam.id, last_edited_by: cast.sam.id }).select('id').single()).data!.id;
});
afterAll(async () => { await destroyCast(cast); });

const setOverride = (who: 'sam' | 'jordan' | 'riley', line: number, type = 'action', project = projectId, script = scriptId) =>
  cast[who].client.from('reading_line_overrides').insert({ project_id: project, script_id: script, line_index: line, forced_type: type }).select('id, forced_by').single();

describe('line overrides', () => {
  it('the owner and the crew can correct a line, and it records who', async () => {
    const a = await setOverride('sam', 3);
    expect(a.error).toBeNull();
    expect(a.data?.forced_by).toBe(cast.sam.id);
    expect((await setOverride('jordan', 4, 'dialogue')).error).toBeNull();
    const rows = (await cast.jordan.client.from('reading_line_overrides').select('line_index, forced_type').eq('script_id', scriptId).order('line_index')).data;
    expect(rows).toEqual([{ line_index: 3, forced_type: 'action' }, { line_index: 4, forced_type: 'dialogue' }]);
  });

  it('an outsider sees none and can write none', async () => {
    expect((await cast.riley.client.from('reading_line_overrides').select('id').eq('script_id', scriptId)).data).toEqual([]);
    expect((await setOverride('riley', 9)).error).not.toBeNull();
    const del = await cast.riley.client.from('reading_line_overrides').delete().eq('script_id', scriptId).select('id');
    expect(del.data ?? []).toEqual([]);
    expect((await cast.sam.client.from('reading_line_overrides').select('id').eq('script_id', scriptId)).data).toHaveLength(2);
  });

  it('one verdict per line; the type and index must be valid; the script must be in the project', async () => {
    expect((await setOverride('sam', 3)).error).not.toBeNull();
    expect((await setOverride('sam', 5, 'villain')).error).not.toBeNull();
    expect((await setOverride('sam', -1)).error).not.toBeNull();
    expect((await setOverride('sam', 6, 'action', projectId, otherScriptId)).error?.message).toMatch(/not in this project/);
  });
});

describe('per-writer memory', () => {
  it('a name verdict is remembered for the person who gave it, and only they can read it', async () => {
    expect((await cast.sam.client.from('reading_corrections').insert({ project_id: projectId, kind: 'not_character', name: 'NIGHT' })).error).toBeNull();
    expect((await cast.sam.client.from('reading_corrections').insert({ project_id: otherProjectId, kind: 'not_character', name: 'NIGHT' })).error).toBeNull();
    const mine = (await cast.sam.client.rpc('reading_memory_for_user', { p_user_id: cast.sam.id })).data as Array<{ kind: string; name: string; count: number }>;
    expect(mine).toEqual([expect.objectContaining({ kind: 'rejected_name', name: 'NIGHT', count: 2 })]);
    // Jordan asking for Sam's memory gets nothing: row security, not the argument, decides.
    expect((await cast.jordan.client.rpc('reading_memory_for_user', { p_user_id: cast.sam.id })).data).toEqual([]);
    expect((await cast.riley.client.from('reading_memory').select('id')).data).toEqual([]);
  });

  it('changing a verdict replaces the old one in the person\'s memory instead of leaving both', async () => {
    // NIGHT was rejected in two projects (count 2). Changing one verdict counts the rejection down and adds a confirmation.
    const change = await cast.sam.client.from('reading_corrections').update({ kind: 'character' }).eq('project_id', projectId).eq('name', 'NIGHT');
    expect(change.error).toBeNull();
    const after = (await cast.sam.client.rpc('reading_memory_for_user', { p_user_id: cast.sam.id })).data as Array<{ kind: string; name: string; count: number }>;
    expect(after.find((r) => r.kind === 'rejected_name' && r.name === 'NIGHT')?.count).toBe(1);
    expect(after.find((r) => r.kind === 'confirmed_name' && r.name === 'NIGHT')?.count).toBe(1);
    // Changing the other one too removes the rejection entirely: nothing stands behind it any more.
    expect((await cast.sam.client.from('reading_corrections').update({ kind: 'character' }).eq('project_id', otherProjectId).eq('name', 'NIGHT')).error).toBeNull();
    const end = (await cast.sam.client.rpc('reading_memory_for_user', { p_user_id: cast.sam.id })).data as Array<{ kind: string; name: string; count: number }>;
    expect(end.some((r) => r.kind === 'rejected_name' && r.name === 'NIGHT')).toBe(false);
    expect(end.find((r) => r.kind === 'confirmed_name' && r.name === 'NIGHT')?.count).toBe(2);
  });

  it('taking a verdict back forgets it, and only in the memory of the person who took it back', async () => {
    const mem = async (who: 'sam' | 'jordan', name: string) =>
      ((await cast[who].client.rpc('reading_memory_for_user', { p_user_id: cast[who].id })).data as Array<{ kind: string; name: string; count: number }>).find((r) => r.name === name);
    // Sam rejects TAKEN in two projects (count 2), and takes one back: counted down, not gone.
    expect((await cast.sam.client.from('reading_corrections').insert({ project_id: projectId, kind: 'not_character', name: 'TAKEN' })).error).toBeNull();
    expect((await cast.sam.client.from('reading_corrections').insert({ project_id: otherProjectId, kind: 'not_character', name: 'TAKEN' })).error).toBeNull();
    expect((await mem('sam', 'TAKEN'))?.count).toBe(2);
    expect((await cast.sam.client.from('reading_corrections').delete().eq('project_id', projectId).eq('name', 'TAKEN')).error).toBeNull();
    expect((await mem('sam', 'TAKEN'))?.count).toBe(1);
    // Taking the last one back removes the entry: the name is read normally again, in this and every script.
    expect((await cast.sam.client.from('reading_corrections').delete().eq('project_id', otherProjectId).eq('name', 'TAKEN')).error).toBeNull();
    expect(await mem('sam', 'TAKEN')).toBeUndefined();
    // Jordan (crew) removing Sam's verdict does not reach into Sam's private memory.
    expect((await cast.sam.client.from('reading_corrections').insert({ project_id: projectId, kind: 'not_character', name: 'KEPT' })).error).toBeNull();
    await cast.jordan.client.from('reading_corrections').delete().eq('project_id', projectId).eq('name', 'KEPT');
    expect((await mem('sam', 'KEPT'))?.count).toBe(1);
  });

  it('nobody writes into another person’s memory', async () => {
    const forged = await cast.jordan.client.from('reading_memory').insert({ user_id: cast.sam.id, kind: 'confirmed_name', name: 'FORGED' });
    expect(forged.error).not.toBeNull();
    const own = await cast.jordan.client.from('reading_memory').insert({ user_id: cast.jordan.id, kind: 'confirmed_name', name: 'MINE' });
    expect(own.error).toBeNull();
    expect((await cast.sam.client.from('reading_memory').select('name').eq('name', 'MINE')).data).toEqual([]);
  });
});
