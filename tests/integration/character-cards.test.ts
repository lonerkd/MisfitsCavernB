import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, anonClient, type Cast } from './support/personas';
import { createCrewedProject, createScript, setVisibility, grantCapability } from './support/project';

// Character cards (4.8 slice 2, 20261127000400): read = anyone who can access the project; write = whoever shapes it.
let cast: Cast;
let projectId: string;
let characterId: string;
let otherCharacterId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Character cards'));
  await grantCapability(cast, projectId, cast.jordan.id, 'script.write');
  await setVisibility(cast, projectId, 'team');
  const scriptId = await createScript(cast, projectId);
  const c = await cast.sam.client.from('script_characters').insert({ script_id: scriptId, name: 'MAYA' }).select('id').single();
  if (c.error) throw c.error;
  characterId = c.data.id;
  // A character on a script of another project: a card for it cannot be filed under this project.
  const other = await cast.sam.client.from('projects').insert({ title: 'Other', creator_id: cast.sam.id }).select('id').single();
  if (other.error) throw other.error;
  const otherScript = await createScript(cast, other.data.id);
  const o = await cast.sam.client.from('script_characters').insert({ script_id: otherScript, name: 'REX' }).select('id').single();
  if (o.error) throw o.error;
  otherCharacterId = o.data.id;
});
afterAll(async () => { await destroyCast(cast); });

const table = (c: any) => c.from('character_cards');
const row = (who: 'sam' | 'jordan' | 'riley', extra: object = {}) => ({ character_id: characterId, project_id: projectId, want: 'To go home', updated_by: cast[who].id, ...extra });

describe('character cards', () => {
  it('the owner writes, updates and deletes a card', async () => {
    const ins = await table(cast.sam.client).insert(row('sam')).select().single();
    expect(ins.error).toBeNull();
    const up = await table(cast.sam.client).update({ flaw: 'Pride' }).eq('character_id', characterId).select().single();
    expect(up.data.flaw).toBe('Pride');
    expect((await table(cast.sam.client).delete().eq('character_id', characterId)).error).toBeNull();
  });

  it('refuses a card filed under another project than its character, and over-long text', async () => {
    expect((await table(cast.sam.client).insert(row('sam', { character_id: otherCharacterId }))).error).not.toBeNull();
    expect((await table(cast.sam.client).insert(row('sam', { occupation: 'x'.repeat(201) }))).error).not.toBeNull();
  });

  it('crew who shape the project write; crew who only view read but cannot write', async () => {
    await table(cast.sam.client).insert(row('sam'));
    const setRole = (role: string) => cast.sam.client.from('project_crew').update({ role }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
    expect((await setRole('viewer')).error).toBeNull();
    expect((await table(cast.jordan.client).select('want').eq('project_id', projectId)).data).toHaveLength(1);
    await table(cast.jordan.client).update({ want: 'changed', updated_by: cast.jordan.id }).eq('character_id', characterId);
    expect((await table(cast.sam.client).select('want').eq('character_id', characterId).single()).data.want).toBe('To go home');
    await table(cast.jordan.client).delete().eq('character_id', characterId);
    expect((await table(cast.sam.client).select('want').eq('character_id', characterId)).data).toHaveLength(1);

    expect((await setRole('contributor')).error).toBeNull();
    const up = await table(cast.jordan.client).update({ need: 'To forgive', updated_by: cast.jordan.id }).eq('character_id', characterId).select().single();
    expect(up.error).toBeNull();
    expect(up.data.need).toBe('To forgive');
  });

  it('an outsider sees nothing and writes nothing; anon too', async () => {
    expect((await table(cast.riley.client).select('*').eq('project_id', projectId)).data).toEqual([]);
    expect((await table(cast.riley.client).insert(row('riley'))).error).not.toBeNull();
    expect((await table(anonClient()).select('*').eq('project_id', projectId)).data ?? []).toEqual([]);
  });
});

describe('character arcs and named relationships (20261127000410, 000420)', () => {
  let luisId: string;
  const setRole = (role: string) => cast.sam.client.from('project_crew').update({ role }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
  const beat = (who: 'sam' | 'jordan' | 'riley', extra: object = {}) => ({ character_id: characterId, project_id: projectId, label: 'The turn', position: 0, created_by: cast[who].id, ...extra });
  const rel = (who: 'sam' | 'jordan' | 'riley', extra: object = {}) => ({ character_id: characterId, other_id: luisId, project_id: projectId, kind: 'Rival', created_by: cast[who].id, ...extra });

  beforeAll(async () => {
    const scripts = await cast.sam.client.from('scripts').select('id').eq('project_id', projectId).limit(1).single();
    const l = await cast.sam.client.from('script_characters').insert({ script_id: scripts.data!.id, name: 'LUIS' }).select('id').single();
    if (l.error) throw l.error;
    luisId = l.data.id;
    expect((await setRole('contributor')).error).toBeNull();
  });

  it('a person who shapes the project adds, reorders and removes beats; a blank label and another project are refused', async () => {
    const ins = await cast.sam.client.from('character_arcs').insert(beat('sam')).select().single();
    expect(ins.error).toBeNull();
    const jb = await cast.jordan.client.from('character_arcs').insert(beat('jordan', { label: 'The low point', position: 1 })).select().single();
    expect(jb.error).toBeNull();
    expect((await cast.jordan.client.from('character_arcs').update({ position: 5 }).eq('id', ins.data!.id).select().single()).data!.position).toBe(5);
    expect((await cast.sam.client.from('character_arcs').insert(beat('sam', { label: '  ' }))).error).not.toBeNull();
    expect((await cast.sam.client.from('character_arcs').insert(beat('sam', { character_id: otherCharacterId }))).error).not.toBeNull();
    expect((await cast.sam.client.from('character_arcs').delete().eq('id', ins.data!.id)).error).toBeNull();
  });

  it('a contributor without Write the script reads beats but cannot add one (perms part 3)', async () => {
    await grantCapability(cast, projectId, cast.jordan.id, 'script.write', false);
    expect((await cast.jordan.client.from('character_arcs').select('id').eq('project_id', projectId)).error).toBeNull();
    expect((await cast.jordan.client.from('character_arcs').insert(beat('jordan'))).error).not.toBeNull();
    expect((await cast.jordan.client.from('character_relationships').insert(rel('jordan'))).error).not.toBeNull();
    await grantCapability(cast, projectId, cast.jordan.id, 'script.write');
  });

  it('a viewer reads but cannot write beats or relationships', async () => {
    expect((await setRole('viewer')).error).toBeNull();
    expect((await cast.jordan.client.from('character_arcs').select('id').eq('project_id', projectId)).data!.length).toBeGreaterThan(0);
    expect((await cast.jordan.client.from('character_arcs').insert(beat('jordan'))).error).not.toBeNull();
    expect((await cast.jordan.client.from('character_relationships').insert(rel('jordan'))).error).not.toBeNull();
    expect((await setRole('contributor')).error).toBeNull();
  });

  it('relationships: two characters of this project, not themselves, one per pair', async () => {
    expect((await cast.sam.client.from('character_relationships').insert(rel('sam'))).error).toBeNull();
    expect((await cast.sam.client.from('character_relationships').insert(rel('sam', { kind: 'Friend' }))).error).not.toBeNull();
    // the same pair written the other way round is the same pair
    expect((await cast.sam.client.from('character_relationships').insert(rel('sam', { character_id: luisId, other_id: characterId, kind: 'Mentor' }))).error?.code).toBe('23505');
    expect((await cast.sam.client.from('character_relationships').insert(rel('sam', { other_id: characterId }))).error).not.toBeNull();
    expect((await cast.sam.client.from('character_relationships').insert(rel('sam', { other_id: otherCharacterId }))).error).not.toBeNull();
    expect((await cast.jordan.client.from('character_relationships').select('kind').eq('project_id', projectId)).data).toHaveLength(1);
  });

  it('authorship never moves on an update (beats and relationships)', async () => {
    const b = await cast.sam.client.from('character_arcs').insert(beat('sam')).select('id').single();
    expect((await cast.jordan.client.from('character_arcs').update({ label: 'Edited', created_by: cast.jordan.id }).eq('id', b.data!.id)).error).toBeNull();
    expect((await cast.sam.client.from('character_arcs').select('created_by').eq('id', b.data!.id).single()).data).toEqual({ created_by: cast.sam.id });
    const r = await cast.sam.client.from('character_relationships').select('id').eq('project_id', projectId).single();
    expect((await cast.jordan.client.from('character_relationships').update({ note: 'x', created_by: cast.jordan.id }).eq('id', r.data!.id)).error).toBeNull();
    expect((await cast.sam.client.from('character_relationships').select('created_by').eq('id', r.data!.id).single()).data).toEqual({ created_by: cast.sam.id });
  });

  it('an outsider and anon see and write neither', async () => {
    for (const t of ["character_arcs", "character_relationships"] as const) {
      expect((await cast.riley.client.from(t).select('*').eq('project_id', projectId)).data).toEqual([]);
      expect((await anonClient().from(t).select('*').eq('project_id', projectId)).data ?? []).toEqual([]);
    }
    expect((await cast.riley.client.from('character_arcs').insert(beat('riley'))).error).not.toBeNull();
    expect((await cast.riley.client.from('character_relationships').insert(rel('riley', { kind: 'Mentor' }))).error).not.toBeNull();
  });
});
