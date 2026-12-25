import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { intakeKey } from '../../lib/intake/keys';
import { anonClient, createCast, destroyCast, type Cast, type Persona } from './support/personas';
import { createCrewedProject } from './support/project';

// Stored intake (migration 20261223130000) as personas: each person's items are their own, on a project they can open,
// once per key. Sam owns both projects, Jordan is crew, Riley is an outsider with a project of their own.
let cast: Cast;
let projectId: string;
let otherProjectId: string;
let rileyProjectId: string;

const row = async (raw: string, project: string) => {
  const k = (await intakeKey(raw))!;
  return { project_id: project, key: k.key, raw: k.raw, flags: k.flags };
};
const add = async (who: Persona, raw: string, project = projectId) =>
  who.client.from('intake_items').insert(await row(raw, project));
const rawsOf = async (who: Persona, project = projectId) => {
  const { data, error } = await who.client.from('intake_items').select('raw').eq('project_id', project).order('raw');
  expect(error).toBeNull();
  return data!.map((r) => r.raw);
};

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Intake'));
  ({ projectId: otherProjectId } = await createCrewedProject(cast, 'Intake elsewhere'));
  const own = await cast.riley.client.from('projects').insert({ title: 'Riley’s', creator_id: cast.riley.id }).select('id').single();
  if (own.error) throw own.error;
  rileyProjectId = own.data.id;
});
afterAll(async () => { await destroyCast(cast); });

describe('intake_items', () => {
  it('keeps what a person adds, verbatim and as theirs', async () => {
    expect((await add(cast.sam, '  https://example.com/a ')).error).toBeNull();
    const { data } = await cast.sam.client.from('intake_items').select('raw, user_id').eq('project_id', projectId);
    expect(data).toEqual([{ raw: '  https://example.com/a ', user_id: cast.sam.id }]);
  });

  it('holds one item per key for a person on a project', async () => {
    const again = await add(cast.sam, 'https://example.com/a');
    expect(again.error?.code).toBe('23505');
    expect(await rawsOf(cast.sam)).toEqual(['  https://example.com/a ']);
  });

  it('lets the same key be kept in another project, and by another person', async () => {
    expect((await add(cast.sam, 'https://example.com/a', otherProjectId)).error).toBeNull();
    expect((await add(cast.jordan, 'https://example.com/a')).error).toBeNull();
    expect((await add(cast.riley, 'https://example.com/a', rileyProjectId)).error).toBeNull();
  });

  it('shows each person only their own, project by project', async () => {
    expect((await add(cast.jordan, 'jordan only')).error).toBeNull();
    expect(await rawsOf(cast.sam)).toEqual(['  https://example.com/a ']);
    expect(await rawsOf(cast.sam, otherProjectId)).toEqual(['https://example.com/a']);
    expect(await rawsOf(cast.jordan)).toEqual(['https://example.com/a', 'jordan only']);
  });

  it('refuses a row written as someone else', async () => {
    const spoof = await cast.jordan.client.from('intake_items').insert({ ...(await row('spoof', projectId)), user_id: cast.sam.id });
    expect(spoof.error?.code).toBe('42501');
  });

  it('lets nobody remove or change another person’s item, and nobody change their own', async () => {
    await cast.sam.client.from('intake_items').delete().eq('user_id', cast.jordan.id);
    await cast.jordan.client.from('intake_items').update({ raw: 'rewritten' }).eq('user_id', cast.jordan.id);
    expect(await rawsOf(cast.jordan)).toEqual(['https://example.com/a', 'jordan only']);
  });

  it('keeps an outsider and a signed-out visitor out', async () => {
    expect(await rawsOf(cast.riley)).toEqual([]);
    expect((await add(cast.riley, 'planted')).error?.code).toBe('42501');
    const anon = anonClient();
    expect((await anon.from('intake_items').select('raw')).data ?? []).toEqual([]);
    expect((await anon.from('intake_items').insert({ ...(await row('anon', projectId)), user_id: cast.sam.id })).error).not.toBeNull();
  });

  it('refuses a key, raw or flag that is not the module’s shape', async () => {
    const good = await row('shape', projectId);
    for (const bad of [{ key: 'ik1:url:abc' }, { key: good.key.replace('ik1', 'ik2') }, { raw: '' }, { raw: 'x'.repeat(20001) }, { flags: ['other'] }]) {
      const res = await cast.sam.client.from('intake_items').insert({ ...good, ...bad });
      expect(res.error?.code, JSON.stringify(bad).slice(0, 60)).toBe('23514');
    }
  });

  it('closes a person’s items to them once they are off the project, and lets them remove their own while on it', async () => {
    const gone = await cast.jordan.client.from('intake_items').delete().eq('raw', 'jordan only').select('raw');
    expect(gone.data).toEqual([{ raw: 'jordan only' }]);
    const off = await cast.sam.client.from('project_crew').delete().eq('project_id', projectId).eq('user_id', cast.jordan.id);
    expect(off.error).toBeNull();
    expect(await rawsOf(cast.jordan)).toEqual([]);
    expect((await add(cast.jordan, 'after leaving')).error?.code).toBe('42501');
  });
});
