import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Client as Pg } from 'pg';
import { createCast, destroyCast, type Cast } from './support/personas';
import { createCrewedProject } from './support/project';

// BACKLOG 3.65 (offline queue, point 3): the offline queue's stale guard compares a row's updated_at with when the queued change was made,
// so every table a signed-in person can update must move updated_at on every update (20261212000800).
let cast: Cast;
let projectId: string;

beforeAll(async () => {
  cast = await createCast();
  ({ projectId } = await createCrewedProject(cast, 'Updated at'));
});
afterAll(async () => { await destroyCast(cast); });

describe('updated_at moves on every update', () => {
  it('no table with an updated_at that a signed-in person can update is left without a trigger that sets it', async () => {
    const pg = new Pg({ connectionString: process.env.SUPABASE_TEST_DB_URL });
    await pg.connect();
    try {
      const { rows } = await pg.query(`
        select c.relname as name
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
        join pg_attribute a on a.attrelid = c.oid and a.attname = 'updated_at' and not a.attisdropped
        where n.nspname = 'public' and c.relkind = 'r'
          and has_table_privilege('authenticated', c.oid, 'UPDATE')
          and not exists (
            select 1 from pg_trigger t join pg_proc p on p.oid = t.tgfoid
            where t.tgrelid = c.oid and not t.tgisinternal
              and (t.tgtype & 2) = 2 and (t.tgtype & 16) = 16   -- BEFORE, UPDATE
              and p.prosrc ~ 'updated_at'
          )
        order by 1`);
      expect(rows.map((r) => r.name)).toEqual([]);
    } finally {
      await pg.end();
    }
  });

  it('an edit to a story beat moves it to the server time, even when the device sends an older one', async () => {
    const made = await cast.sam.client.from('project_beats').insert({ project_id: projectId, title: 'Inciting incident', created_by: cast.sam.id }).select('id, updated_at').single();
    expect(made.error).toBeNull();
    const before = Date.now();
    const edited = await cast.sam.client.from('project_beats').update({ title: 'The call', updated_at: '2001-01-01T00:00:00Z' }).eq('id', made.data!.id).select('updated_at').single();
    expect(edited.error).toBeNull();
    expect(Date.parse(edited.data!.updated_at!)).toBeGreaterThanOrEqual(before - 5_000);
    expect(Date.parse(edited.data!.updated_at!)).toBeGreaterThan(Date.parse(made.data!.updated_at!));
  });
});
