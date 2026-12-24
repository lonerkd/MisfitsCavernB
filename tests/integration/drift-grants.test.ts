import { readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The drift check is only as good as what supabase/fingerprint.sql reads. A grant made outside a migration on a table or
// a column changes what the API may do, so it must change a line. Each change here is made in a transaction and rolled back.
const DB_URL = process.env.SUPABASE_DB_URL_LOCAL || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const QUERY = readFileSync('supabase/fingerprint.sql', 'utf8');

describe('schema fingerprint: table and column grants', () => {
  const db = new pg.Client({ connectionString: DB_URL });
  beforeAll(async () => { await db.connect(); await db.query('set search_path = "$user", public, extensions'); });
  afterAll(async () => { await db.end(); });

  const lines = async () => new Set((await db.query<{ line: string }>(QUERY)).rows.map((r) => r.line));
  /** The lines a change adds and removes; nothing is kept. */
  async function changes(sql: string) {
    const before = await lines();
    await db.query('begin');
    try {
      await db.query(sql);
      const after = await lines();
      return { added: [...after].filter((l) => !before.has(l)), removed: [...before].filter((l) => !after.has(l)) };
    } finally {
      await db.query('rollback');
    }
  }

  it.each([
    ['a table grant taken away', 'revoke truncate on public.projects from anon', /^grant table public\.projects to anon (?!.*TRUNCATE)/],
    ['a grant to everyone', 'grant select on public.projects to public', /^grant table public\.projects to PUBLIC SELECT$/],
    ['a grant on an internal table', 'grant select on internal.push_config to anon', /^grant table internal\.push_config to anon SELECT$/],
    ['a column grant', 'grant update (title) on public.projects to anon', /^grant column public\.projects\.title to anon UPDATE$/],
  ])('%s shows as drift', async (_, sql, expected) => {
    expect((await changes(sql)).added).toEqual(expect.arrayContaining([expect.stringMatching(expected)]));
  });

  it('a view grant that is taken away shows as drift', async () => {
    const { removed } = await changes('revoke all on public.film_graph_ambiguous_names from authenticated');
    expect(removed.join('\n')).toMatch(/grant table public\.film_graph_ambiguous_names to authenticated /);
  });

  // storage.objects' grants belong to supabase_storage_admin, which the local login cannot revoke from.
  it('reads the grants on storage.objects', async () => {
    expect([...(await lines())].join('\n')).toMatch(/^grant table storage\.objects to anon /m);
  });
});
