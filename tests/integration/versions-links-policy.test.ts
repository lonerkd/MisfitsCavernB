import { readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// A version of a thing keeps the labels of what it is linked to, and leaves out the kinds a reader of the project may not see
// (migration 20270102100000 hard-codes them; the test reads that file, so it holds on a stack not yet migrated to it). That list must follow the "entities read" policy: a kind the policy restricts and
// the version does not leave out would put its label into a snapshot every member reads. This fails when the two stop matching.
let db: pg.Client;
beforeAll(async () => {
  db = new pg.Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
});
afterAll(async () => { await db.end(); });

const quoted = (s: string) => [...s.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);

describe('the kinds a version leaves out of its links', () => {
  it('are exactly the kinds the entities read policy restricts', async () => {
    const policy = (await db.query(`select qual from pg_policies where schemaname = 'public' and tablename = 'entities' and policyname = 'entities read'`)).rows[0]?.qual as string;
    expect(policy).toBeTruthy();
    // Every `kind <> 'x'` (or `kind = 'x'` reached through an OR) the policy names is a restricted kind.
    const restricted = new Set([...policy.matchAll(/kind\)?(?:::text)? <> '([a-z_]+)'/g)].map((m) => m[1]));
    expect(restricted.size).toBeGreaterThan(0);

    const def = readFileSync('supabase/migrations/20270102100000_item_versions_links.sql', 'utf8');
    const lists = [...def.matchAll(/en\.kind not in \(([^)]*)\)/g)].map((m) => new Set(quoted(m[1])));
    const media = [...def.matchAll(/en\.kind <> 'media'/g)].length;
    // Two link directions, each with the same list and the same media rule.
    expect(lists).toHaveLength(2);
    expect(media).toBe(2);
    const left = new Set([...lists[0], 'media']);
    expect([...left].sort()).toEqual([...restricted].sort());
    expect([...lists[1]].sort()).toEqual([...lists[0]].sort());
  });
});
