import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, createCast, destroyCast, type Cast } from './support/personas';

// Badges on a profile (profile_badges) and who a hub post is shown to (hub_posts.viewer). Sam is an admin, Jordan holds the
// contributor badge, Riley holds nothing. Everyone signed in reads badges; only admins grant them; a narrower post is read
// by its viewers and admins only, and cannot be marked important (that would notify every account).
let cast: Cast;
const posts: string[] = [];

beforeAll(async () => {
  cast = await createCast();
  await adminClient().from('profiles').update({ is_admin: true }).eq('id', cast.sam.id);
  await adminClient().from('profile_badges').insert({ user_id: cast.jordan.id, badge: 'contributor' });
});

afterAll(async () => {
  if (posts.length) await adminClient().from('hub_posts').delete().in('id', posts);
  await adminClient().from('profile_badges').delete().in('user_id', [cast.sam.id, cast.jordan.id, cast.riley.id]);
  await adminClient().from('profiles').update({ is_admin: false }).eq('id', cast.sam.id);
  await destroyCast(cast);
});

async function post(viewer: string, extra: Record<string, unknown> = {}) {
  const { data, error } = await cast.sam.client.from('hub_posts')
    .insert({ title: `For ${viewer}`, body: 'Body', viewer, published_at: new Date().toISOString(), ...extra }).select('id').single();
  expect(error).toBeNull();
  posts.push(data!.id);
  return data!.id as string;
}

describe('badges', () => {
  it('every signed-in person reads them', async () => {
    const { data, error } = await cast.riley.client.from('profile_badges').select('badge').eq('user_id', cast.jordan.id);
    expect(error).toBeNull();
    expect(data!.map((r) => r.badge)).toEqual(['contributor']);
  });

  it('only an admin grants or removes one', async () => {
    const mine = await cast.riley.client.from('profile_badges').insert({ user_id: cast.riley.id, badge: 'vip' });
    expect(mine.error).not.toBeNull();
    const theirs = await cast.jordan.client.from('profile_badges').delete().eq('user_id', cast.jordan.id);
    const still = await adminClient().from('profile_badges').select('badge').eq('user_id', cast.jordan.id);
    expect(theirs.error ?? null).toBeNull();
    expect(still.data!.length).toBe(1);
    const granted = await cast.sam.client.from('profile_badges').insert({ user_id: cast.riley.id, badge: 'supporter' });
    expect(granted.error).toBeNull();
    const removed = await cast.sam.client.from('profile_badges').delete().eq('user_id', cast.riley.id).eq('badge', 'supporter');
    expect(removed.error).toBeNull();
  });

  it('an unknown badge is refused', async () => {
    const { error } = await cast.sam.client.from('profile_badges').insert({ user_id: cast.riley.id, badge: 'king' });
    expect(error).not.toBeNull();
  });
});

describe('who a post is shown to', () => {
  it('everyone signed in reads an everyone post; a contributors post only its viewers and admins; an admins post only admins', async () => {
    const all = await post('everyone');
    const contrib = await post('contributors');
    const adminsOnly = await post('admins');
    const read = async (who: typeof cast.sam) =>
      ((await who.client.from('hub_posts').select('id').in('id', [all, contrib, adminsOnly])).data ?? []).map((r) => r.id).sort();
    expect(await read(cast.riley)).toEqual([all]);
    expect(await read(cast.jordan)).toEqual([all, contrib].sort());
    expect(await read(cast.sam)).toEqual([all, contrib, adminsOnly].sort());
  });

  it('a supporters post is read by any badge holder, not by someone with none', async () => {
    const id = await post('supporters');
    expect((await cast.riley.client.from('hub_posts').select('id').eq('id', id)).data).toEqual([]);
    expect((await cast.jordan.client.from('hub_posts').select('id').eq('id', id)).data).toEqual([{ id }]);
  });

  it('a narrower post cannot be important; a feature post can be written', async () => {
    const { error } = await cast.sam.client.from('hub_posts').insert({ title: 'Loud', body: 'x', viewer: 'admins', important: true });
    expect(error).not.toBeNull();
    const incident = await cast.sam.client.from('hub_posts').insert({ title: 'Outage', body: 'x', kind: 'incident', severity: 'minor', viewer: 'admins', published_at: new Date().toISOString() });
    expect(incident.error).not.toBeNull();
    await post('everyone', { kind: 'feature' });
  });
});
