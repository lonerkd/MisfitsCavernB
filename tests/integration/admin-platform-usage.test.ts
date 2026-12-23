import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { adminClient, createCast, destroyCast, type Cast } from './support/personas';

let cast: Cast;
beforeAll(async () => {
  cast = await createCast();
  await adminClient().from('profiles').update({ is_admin: true }).eq('id', cast.riley.id);
});
afterAll(async () => {
  await adminClient().from('profiles').update({ is_admin: false }).eq('id', cast.riley.id);
  await destroyCast(cast);
});

describe('admin_platform_usage', () => {
  it('gives an admin the sizes and refuses everyone else', async () => {
    const ok = await cast.riley.client.rpc('admin_platform_usage');
    expect(ok.error).toBeNull();
    const u = ok.data as { database_bytes: number; largest_tables: unknown[] };
    expect(u.database_bytes).toBeGreaterThan(0);
    expect(u.largest_tables.length).toBeGreaterThan(0);
    expect((await cast.sam.client.rpc('admin_platform_usage')).error).not.toBeNull();
    expect((await cast.jordan.client.rpc('admin_platform_usage')).error).not.toBeNull();
  });
});
