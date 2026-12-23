import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, anonClient, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// Casting decision history (4.15): owner shapes, crew reads, outsiders nothing.
let cast: Cast;
let projectId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Casting history'));
});
afterAll(async () => { await destroyCast(cast); });

const table = (c: any) => c.from('casting_history');

describe('casting history', () => {
  it('the owner writes and reads history', async () => {
    const { error } = await table(cast.sam.client).insert({ project_id: projectId, character_name: 'MAYA', action: 'cast', actor_id: cast.sam.id });
    expect(error).toBeNull();
    const { data } = await table(cast.sam.client).select('action').eq('project_id', projectId);
    expect(data).toHaveLength(1);
  });

  it('crew can read but not write', async () => {
    const { data } = await table(cast.jordan.client).select('action').eq('project_id', projectId);
    expect(data).toHaveLength(1);
    const { error } = await table(cast.jordan.client).insert({ project_id: projectId, character_name: 'MAYA', action: 'cast' });
    expect(error).not.toBeNull();
  });

  it('an outsider sees nothing and writes nothing; anon too', async () => {
    expect((await table(cast.riley.client).select('*').eq('project_id', projectId)).data).toEqual([]);
    expect((await table(cast.riley.client).insert({ project_id: projectId, character_name: 'MAYA', action: 'cast' })).error).not.toBeNull();
    expect((await table(anonClient()).select('*').eq('project_id', projectId)).data ?? []).toEqual([]);
  });
});

describe('casting history is linked to the character and keeps its name (20261127000800)', () => {
  const character = async (name: string) => {
    const { data } = await cast.sam.client.from('characters').select('id').eq('project_id', projectId).eq('name', name).single();
    if (!data) throw new Error(`character ${name} not found`);
    return data;
  };

  it('a decision written by name is linked to the character, made if new', async () => {
    const ins = await table(cast.sam.client).insert({ project_id: projectId, character_name: 'Rex', action: 'cast', actor_id: cast.sam.id }).select('character_id').single();
    expect(ins.error).toBeNull();
    const ch = await character('REX');
    expect(ins.data.character_id).toBe(ch.id);
  });

  it('a decision written with the id of a character since renamed links to it, and makes no ghost of the old name', async () => {
    const made = await cast.sam.client.from('characters').insert({ project_id: projectId, name: 'KIT' }).select('id').single();
    expect(made.error).toBeNull();
    expect((await cast.sam.client.from('characters').update({ name: 'KIT NORTH' }).eq('id', made.data!.id)).error).toBeNull();
    // a second tab still shows KIT: it sends the id with the old name
    const ins = await table(cast.sam.client).insert({ project_id: projectId, character_id: made.data!.id, character_name: 'Kit', action: 'cast', actor_id: cast.sam.id }).select('character_id, character_name').single();
    expect(ins.error).toBeNull();
    expect(ins.data.character_id).toBe(made.data!.id);
    expect(ins.data.character_name).toBe('Kit'); // a log keeps the name it was written under
    const ghost = await cast.sam.client.from('characters').select('id').eq('project_id', projectId).eq('name', 'KIT');
    expect(ghost.data).toEqual([]);
  });

  it('crew read the link; an outsider reads nothing', async () => {
    const ch = await character('REX');
    expect((await table(cast.jordan.client).select('id').eq('character_id', ch.id)).data).toHaveLength(1);
    expect((await table(cast.riley.client).select('id').eq('character_id', ch.id)).data).toEqual([]);
  });

  it('a rename keeps the name the decision was made under, and the link', async () => {
    const ch = await character('REX');
    expect((await cast.sam.client.from('characters').update({ name: 'REX ALDO' }).eq('id', ch.id)).error).toBeNull();
    const { data } = await table(cast.sam.client).select('character_name, character_id').eq('project_id', projectId).eq('character_id', ch.id).single();
    expect(data.character_name).toBe('Rex'); // verbatim, as written
    expect(data.character_id).toBe(ch.id);
  });

  it('nobody rewrites history, the owner included', async () => {
    const ch = await character('REX ALDO');
    for (const who of [cast.sam, cast.jordan]) {
      const res = await table(who.client).update({ action: 'released' }).eq('character_id', ch.id).select('id');
      expect(res.data ?? []).toEqual([]);
    }
    const { data } = await table(cast.sam.client).select('action').eq('character_id', ch.id).single();
    expect(data.action).toBe('cast');
  });

  it('removing the character unlinks the decision but keeps it', async () => {
    const ch = await character('REX ALDO');
    expect((await cast.sam.client.from('characters').delete().eq('id', ch.id)).error).toBeNull();
    const { data } = await table(cast.sam.client).select('character_id, character_name').eq('project_id', projectId).eq('character_name', 'Rex').single();
    expect(data).not.toBeNull();
    expect(data.character_id).toBeNull();
  });
});

describe('casting history follows Decide casting (20261212000100)', () => {
  const grant = async (granted: boolean) => {
    await cast.sam.client.from('crew_capability_overrides').delete().eq('project_id', projectId).eq('user_id', cast.jordan.id).eq('capability', 'casting.decide');
    return cast.sam.client.from('crew_capability_overrides').insert({ project_id: projectId, user_id: cast.jordan.id, capability: 'casting.decide', granted });
  };
  it('crew who decide casting record a decision as themselves, never as someone else; revoked, they cannot', async () => {
    expect((await grant(true)).error).toBeNull();
    expect((await table(cast.jordan.client).insert({ project_id: projectId, character_name: 'LUX', action: 'cast', actor_id: cast.sam.id })).error).not.toBeNull();
    expect((await table(cast.jordan.client).insert({ project_id: projectId, character_name: 'LUX', action: 'cast', actor_id: cast.jordan.id })).error).toBeNull();
    expect((await grant(false)).error).toBeNull();
    expect((await table(cast.jordan.client).insert({ project_id: projectId, character_name: 'LUX', action: 'cast', actor_id: cast.jordan.id })).error).not.toBeNull();
    await cast.sam.client.from('crew_capability_overrides').delete().eq('project_id', projectId).eq('user_id', cast.jordan.id);
  });
});
