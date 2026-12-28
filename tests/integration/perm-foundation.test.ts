import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// Permissions redesign, parts 1 and 2 (20261228020000): the new keys exist but are not live, the tier templates are
// reference data, and `has_capability` now goes through `member_has_capability` with the same answers as before.
// Sam owns, Jordan is crew (a contributor), Riley is outside.
let cast: Cast;
let projectId: string;

const NEW_KEYS = ['crew.hire', 'media.curate', 'post.write', 'project.comment', 'project.contribute', 'project.setup', 'release.write', 'share.publish', 'shots.write'];

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Permission foundation'));
});
afterAll(async () => { await destroyCast(cast); });

const caps = async (who: 'sam' | 'jordan' | 'riley'): Promise<string[]> => {
  const r = await cast[who].client.rpc('my_capabilities', { pid: projectId });
  expect(r.error).toBeNull();
  return (r.data as string[]) ?? [];
};

describe('the new keys wait until their area moves', () => {
  it('exist, are not live, and nobody is told they hold one', async () => {
    const rows = (await cast.riley.client.from('capabilities').select('key, live').in('key', NEW_KEYS)).data ?? [];
    expect(rows.map((r) => r.key).sort()).toEqual(NEW_KEYS);
    expect(rows.every((r) => r.live === false)).toBe(true);
    for (const who of ['sam', 'jordan', 'riley'] as const) {
      const mine = await caps(who);
      expect(mine.filter((k) => NEW_KEYS.includes(k)), who).toEqual([]);
    }
  });

  it('the owner still holds every live capability, the outsider none', async () => {
    const live = ((await cast.sam.client.from('capabilities').select('key').eq('live', true)).data ?? []).map((r) => r.key).sort();
    expect(await caps('sam')).toEqual(live);
    expect(await caps('riley')).toEqual([]);
  });
});

describe('tier templates are reference data', () => {
  it('anyone reads them; nobody but an admin adds or removes one', async () => {
    const rows = (await cast.riley.client.from('tier_capabilities').select('tier, capability')).data ?? [];
    expect(rows).toContainEqual({ tier: 'lead', capability: 'crew.hire' });
    for (const who of ['sam', 'jordan', 'riley'] as const) {
      expect((await cast[who].client.from('tier_capabilities').insert({ tier: 'viewer', capability: 'budget.write' })).error, who).not.toBeNull();
      const del = await cast[who].client.from('tier_capabilities').delete().eq('tier', 'lead').select('tier');
      expect(del.data ?? [], who).toEqual([]);
      expect((await cast[who].client.from('capabilities').update({ live: true }).eq('key', 'crew.hire').select('key')).data ?? [], who).toEqual([]);
    }
  });

  it('a lead gains no live capability from the tier yet', async () => {
    const sam = cast.sam.client;
    const before = await caps('jordan');
    expect((await sam.from('project_crew').update({ role: 'lead' }).eq('project_id', projectId).eq('user_id', cast.jordan.id).select('user_id')).data).toHaveLength(1);
    try {
      expect(await caps('jordan')).toEqual(before);
    } finally {
      await sam.from('project_crew').update({ role: 'contributor' }).eq('project_id', projectId).eq('user_id', cast.jordan.id);
    }
  });
});

describe('the helpers stay out of reach', () => {
  it('member_has_capability is not callable by a signed-in person', async () => {
    // The internal schema is not exposed and the function is revoked from signed-in people.
    const client = cast.jordan.client as unknown as { schema: (s: string) => { rpc: (f: string, a: object) => Promise<{ error: unknown }> } };
    const r = await client.schema('internal').rpc('member_has_capability', { pid: projectId, uid: cast.sam.id, cap: 'budget.write' });
    expect(r.error).not.toBeNull();
  });
});
