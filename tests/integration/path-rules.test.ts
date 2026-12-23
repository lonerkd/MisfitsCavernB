import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, anonClient, createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// The Path's rules (Project OS slice 2): everyone signed in reads the admin's edits, only an admin writes them, and
// they ride in project_state. Sam is made the platform admin; Jordan (crew), Riley (outsider) and anon are refused.
let cast: Cast;
let projectId: string;
const KEY = 'milestone:logline';

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'PathRules'));
  await adminClient().from('path_rules').delete().like('key', 'milestone:%');
  await adminClient().from('profiles').update({ is_admin: true }).eq('id', cast.sam.id);
});
afterAll(async () => {
  await adminClient().from('path_rules').delete().like('key', 'milestone:%');
  await adminClient().from('profiles').update({ is_admin: false }).eq('id', cast.sam.id);
  await destroyCast(cast);
});

describe('path_rules', () => {
  it('an admin adds, edits and removes a rule edit; the key and the patch are checked', async () => {
    const sam = cast.sam.client;
    expect((await sam.from('path_rules').insert({ key: 'nonsense', patch: {}, updated_by: cast.sam.id })).error).not.toBeNull();
    expect((await sam.from('path_rules').insert({ key: KEY, patch: [] as never, updated_by: cast.sam.id })).error).not.toBeNull();
    expect((await sam.from('path_rules').insert({ key: KEY, patch: { label: 'Say it in a line' }, updated_by: cast.sam.id })).error).toBeNull();
    const upd = await sam.from('path_rules').update({ off: true, updated_by: cast.sam.id }).eq('key', KEY).select('key, off');
    expect(upd.data).toEqual([{ key: KEY, off: true }]);
    expect((await sam.from('path_rules').update({ off: false, updated_by: cast.sam.id }).eq('key', KEY)).error).toBeNull();
  });

  it('an admin cannot sign the change as someone else', async () => {
    const r = await cast.sam.client.from('path_rules').update({ updated_by: cast.jordan.id }).eq('key', KEY).select('key');
    expect(r.error ?? r.data?.length === 0).toBeTruthy();
  });

  it('crew and an outsider read the rules, and project_state carries them', async () => {
    for (const who of [cast.jordan, cast.riley]) {
      const r = await who.client.from('path_rules').select('key, patch, off');
      expect(r.error).toBeNull();
      expect(r.data).toEqual([{ key: KEY, patch: { label: 'Say it in a line' }, off: false }]);
    }
    const state = (await cast.jordan.client.rpc('project_state', { p_project: projectId })).data as { rules: unknown };
    expect(state.rules).toEqual([{ key: KEY, patch: { label: 'Say it in a line' }, off: false }]);
  });

  it('owner-who-is-not-admin, crew, an outsider and a signed-out visitor cannot write', async () => {
    await adminClient().from('profiles').update({ is_admin: false }).eq('id', cast.sam.id);
    try {
      for (const who of [cast.sam, cast.jordan, cast.riley]) {
        expect((await who.client.from('path_rules').insert({ key: 'milestone:script', patch: {}, updated_by: who.id })).error).not.toBeNull();
        const upd = await who.client.from('path_rules').update({ off: true }).eq('key', KEY).select('key');
        expect(upd.data ?? []).toEqual([]);
        const del = await who.client.from('path_rules').delete().eq('key', KEY).select('key');
        expect(del.data ?? []).toEqual([]);
      }
      expect((await anonClient().from('path_rules').insert({ key: 'milestone:script', patch: {}, updated_by: cast.sam.id })).error).not.toBeNull();
      expect((await anonClient().from('path_rules').select('key')).data ?? []).toEqual([]);
      const still = await adminClient().from('path_rules').select('key').eq('key', KEY);
      expect(still.data).toEqual([{ key: KEY }]);
    } finally {
      await adminClient().from('profiles').update({ is_admin: true }).eq('id', cast.sam.id);
    }
  });

  it('removing the row puts the shipped rule back (the state carries nothing)', async () => {
    expect((await cast.sam.client.from('path_rules').delete().eq('key', KEY)).error).toBeNull();
    const state = (await cast.jordan.client.rpc('project_state', { p_project: projectId })).data as { rules: unknown };
    expect(state.rules).toEqual([]);
  });
});
