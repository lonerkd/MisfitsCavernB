import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, anonClient, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// Casting auditions (4.15): owner shapes, crew reads, outsiders nothing.
let cast: Cast;
let projectId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Casting auditions'));
});
afterAll(async () => { await destroyCast(cast); });

const table = (c: any) => c.from('casting_auditions');

describe('casting auditions', () => {
  it('the owner schedules and reads an audition', async () => {
    const { error } = await table(cast.sam.client).insert({ project_id: projectId, character_name: 'MAYA', crew_user_id: cast.jordan.id, scheduled_at: '2026-11-20T14:00:00Z' });
    expect(error).toBeNull();
    const { data } = await table(cast.sam.client).select('scheduled_at').eq('project_id', projectId);
    expect(data).toHaveLength(1);
  });

  it('crew can read but not schedule', async () => {
    const { data } = await table(cast.jordan.client).select('scheduled_at').eq('project_id', projectId);
    expect(data).toHaveLength(1);
    const { error } = await table(cast.jordan.client).insert({ project_id: projectId, character_name: 'MAYA', crew_user_id: cast.jordan.id, scheduled_at: '2026-11-21T10:00:00Z' });
    expect(error).not.toBeNull();
  });

  it('an outsider sees nothing and writes nothing; anon too', async () => {
    expect((await table(cast.riley.client).select('*').eq('project_id', projectId)).data).toEqual([]);
    expect((await table(cast.riley.client).insert({ project_id: projectId, character_name: 'MAYA', crew_user_id: cast.jordan.id, scheduled_at: '2026-11-21T10:00:00Z' })).error).not.toBeNull();
    expect((await table(anonClient()).select('*').eq('project_id', projectId)).data ?? []).toEqual([]);
  });
});

describe('casting auditions follow the character (20261127000800)', () => {
  const character = async (name: string) => {
    const { data } = await cast.sam.client.from('characters').select('id').eq('project_id', projectId).eq('name', name).single();
    if (!data) throw new Error(`character ${name} not found`);
    return data;
  };

  it('an audition scheduled by name is linked to the character, made if new', async () => {
    const ins = await table(cast.sam.client).insert({ project_id: projectId, character_name: 'Rex', crew_user_id: cast.jordan.id, scheduled_at: '2026-11-22T09:00:00Z' }).select('character_id').single();
    expect(ins.error).toBeNull();
    const ch = await character('REX');
    expect(ins.data.character_id).toBe(ch.id);
  });

  it('an audition written with the id of a character since renamed follows the id, and makes no ghost of the old name', async () => {
    const made = await cast.sam.client.from('characters').insert({ project_id: projectId, name: 'KIT' }).select('id').single();
    expect(made.error).toBeNull();
    expect((await cast.sam.client.from('characters').update({ name: 'KIT NORTH' }).eq('id', made.data!.id)).error).toBeNull();
    const ins = await table(cast.sam.client).insert({ project_id: projectId, character_id: made.data!.id, character_name: 'Kit', crew_user_id: cast.jordan.id, scheduled_at: '2026-11-23T09:00:00Z' }).select('character_id, character_name').single();
    expect(ins.error).toBeNull();
    expect(ins.data.character_id).toBe(made.data!.id);
    expect(ins.data.character_name).toBe('KIT NORTH'); // an audition is a plan: the name is brought in line
    const ghost = await cast.sam.client.from('characters').select('id').eq('project_id', projectId).eq('name', 'KIT');
    expect(ghost.data).toEqual([]);
  });

  it('crew read the link; an outsider still reads nothing', async () => {
    const ch = await character('REX');
    expect((await table(cast.jordan.client).select('id').eq('project_id', projectId).eq('character_id', ch.id)).data).toHaveLength(1);
    expect((await table(cast.riley.client).select('id').eq('character_id', ch.id)).data).toEqual([]);
  });

  it('crew cannot move an audition onto another character', async () => {
    const maya = await character('MAYA');
    const rex = await character('REX');
    const res = await table(cast.jordan.client).update({ character_id: maya.id }).eq('character_id', rex.id).select('id');
    expect(res.data ?? []).toEqual([]);
    const { data } = await table(cast.sam.client).select('character_id').eq('project_id', projectId).eq('crew_user_id', cast.jordan.id).eq('scheduled_at', '2026-11-22T09:00:00+00:00').single();
    expect(data.character_id).toBe(rex.id);
  });

  it('a rename carries the audition: the name follows, the link stays', async () => {
    const ch = await character('REX');
    expect((await cast.sam.client.from('characters').update({ name: 'REX ALDO' }).eq('id', ch.id)).error).toBeNull();
    const { data } = await table(cast.sam.client).select('character_name, character_id').eq('project_id', projectId).eq('character_id', ch.id).single();
    expect(data.character_name).toBe('REX ALDO');
    expect(data.character_id).toBe(ch.id);
  });

  it('removing the character unlinks the audition but keeps it', async () => {
    const ch = await character('REX ALDO');
    expect((await cast.sam.client.from('characters').delete().eq('id', ch.id)).error).toBeNull();
    const { data } = await table(cast.sam.client).select('character_id').eq('project_id', projectId).eq('character_name', 'REX ALDO').single();
    expect(data).not.toBeNull();
    expect(data.character_id).toBeNull();
  });
});

describe('casting auditions follow Decide casting (20261212000100)', () => {
  const grant = async (granted: boolean) => {
    await cast.sam.client.from('crew_capability_overrides').delete().eq('project_id', projectId).eq('user_id', cast.jordan.id).eq('capability', 'casting.decide');
    return cast.sam.client.from('crew_capability_overrides').insert({ project_id: projectId, user_id: cast.jordan.id, capability: 'casting.decide', granted });
  };
  it('crew granted Decide casting schedule, move and cancel an audition under their own name; revoked, they cannot', async () => {
    expect((await grant(true)).error).toBeNull();
    const at = '2026-12-20T10:00:00Z';
    expect((await table(cast.jordan.client).insert({ project_id: projectId, character_name: 'LUX', crew_user_id: cast.jordan.id, scheduled_at: at, created_by: cast.sam.id })).error).not.toBeNull();
    const ins = await table(cast.jordan.client).insert({ project_id: projectId, character_name: 'LUX', crew_user_id: cast.jordan.id, scheduled_at: at, created_by: cast.jordan.id }).select('id').single();
    expect(ins.error).toBeNull();
    expect((await table(cast.jordan.client).update({ scheduled_at: '2026-12-20T11:00:00Z' }).eq('id', ins.data.id).select('id')).data).toHaveLength(1);
    await table(cast.jordan.client).update({ created_by: cast.sam.id }).eq('id', ins.data.id);
    expect((await table(cast.sam.client).select('created_by').eq('id', ins.data.id).single()).data?.created_by).toBe(cast.jordan.id);
    expect((await table(cast.jordan.client).delete().eq('id', ins.data.id).select('id')).data).toHaveLength(1);
    expect((await grant(false)).error).toBeNull();
    expect((await table(cast.jordan.client).insert({ project_id: projectId, character_name: 'LUX', crew_user_id: cast.jordan.id, scheduled_at: at })).error).not.toBeNull();
    await cast.sam.client.from('crew_capability_overrides').delete().eq('project_id', projectId).eq('user_id', cast.jordan.id);
  });
});
