import { readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The drift check is only as good as what supabase/fingerprint.sql reads. A table or column grant made outside a
// migration changes what the API may do, so it has to change a line. Each change is made in a transaction and rolled back.
const DB_URL = process.env.SUPABASE_DB_URL_LOCAL || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const QUERY = readFileSync('supabase/fingerprint.sql', 'utf8');

describe('schema fingerprint: table and column grants', () => {
  const db = new pg.Client({ connectionString: DB_URL });
  beforeAll(async () => { await db.connect(); await db.query('set search_path = "$user", public, extensions'); });
  afterAll(async () => { await db.end(); });

  const lines = async () => (await db.query<{ line: string }>(QUERY)).rows.map((r) => r.line);
  /** The lines a change adds; nothing is kept. */
  async function added(sql: string) {
    const before = new Set(await lines());
    await db.query('begin');
    try {
      await db.query(sql);
      return (await lines()).filter((l) => !before.has(l));
    } finally {
      await db.query('rollback');
    }
  }

  it.each([
    ['a table grant taken from anon', 'revoke truncate on public.projects from anon', /^grant table projects anon (?!.*TRUNCATE)/],
    ['a table grant to everyone', 'grant select on public.projects to public', /^grant table projects PUBLIC SELECT$/],
    ['a column grant', 'grant update (title) on public.projects to anon', /^grant column projects\.title anon UPDATE$/],
    ['a column grant to everyone', 'grant select (title) on public.projects to public', /^grant column projects\.title PUBLIC SELECT$/],
  ])('%s shows as drift', async (_, sql, line) => {
    expect(await added(sql)).toEqual(expect.arrayContaining([expect.stringMatching(line)]));
  });

  // storage.objects' grants belong to supabase_storage_admin, which the local login cannot revoke from.
  it.each(['anon', 'authenticated'])('reads what %s holds on storage.objects', async (role) => {
    expect((await lines()).some((l) => l.startsWith(`grant table storage.objects ${role} `))).toBe(true);
  });
});
