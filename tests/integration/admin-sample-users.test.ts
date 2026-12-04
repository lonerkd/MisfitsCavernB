import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, adminClient, type Cast } from './support/personas';

// Sample accounts on the admin user list: admin_list_users has always
// returned every profile, but nothing on the row said which accounts were
// sample — the seeded people were indistinguishable from real members on
// the screen the owner manages accounts from (his ask, Dec 3, 2026). The
// flag now rides the list, for admins only: a member asking for the list
// is still refused outright, so sample-ness is not public information.
let cast: Cast;

beforeAll(async () => {
  cast = await createCast();
  const db = adminClient();
  await db.from('profiles').update({ is_admin: true }).eq('id', cast.sam.id);
  await db.from('profiles').update({ is_sample: true }).eq('id', cast.jordan.id);
});
afterAll(async () => { await destroyCast(cast); });

describe('sample accounts on the admin user list', () => {
  it('the list names who is sample and who is not', async () => {
    const list = (await cast.sam.client.rpc('admin_list_users')).data ?? [];
    expect(list.find((u) => u.id === cast.jordan.id)?.is_sample).toBe(true);
    expect(list.find((u) => u.id === cast.riley.id)?.is_sample).toBe(false);
    expect(list.find((u) => u.id === cast.sam.id)?.is_sample).toBe(false);
  });

  it('a member still cannot read the list at all', async () => {
    expect((await cast.riley.client.rpc('admin_list_users')).error).not.toBeNull();
  });
});
