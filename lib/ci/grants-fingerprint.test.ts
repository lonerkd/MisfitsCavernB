import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The schema snapshot records table and column privileges for the two API roles and PUBLIC (BACKLOG 3.65, the fingerprint's grants).
// These pin what the snapshot says today, so a grant that appears or disappears is a decision in a diff, not an accident.
const lines = readFileSync('supabase/schema.fingerprint', 'utf8').split('\n');
const tableGrants = lines.filter((l) => l.startsWith('grant table '));
const grantsOf = (role: string) => new Map(tableGrants.filter((l) => l.split(' ')[3] === role).map((l) => [l.split(' ')[2], l.split(' ')[4].split(',')]));
/** What a signed-out caller holds on a table or any of its columns: its own grants and PUBLIC's, which it inherits. */
const signedOut = (snapshot: string[], table: string) => snapshot
  .map((l) => l.split(' '))
  .filter((w) => w[0] === 'grant' && (w[2] === table || w[2].startsWith(`${table}.`)) && (w[3] === 'anon' || w[3] === 'PUBLIC'))
  .flatMap((w) => w[4].split(','));

describe('the snapshot records privileges', () => {
  it('lists a table grant line for each role that holds one, with privileges sorted and no Postgres-17-only MAINTAIN', () => {
    expect(tableGrants.length).toBeGreaterThan(100);
    for (const l of tableGrants) {
      const privs = l.split(' ')[4].split(',');
      expect(privs).toEqual([...privs].sort());
      expect(privs).not.toContain('MAINTAIN');
    }
    expect(lines.filter((l) => l.startsWith('grant column ')).length).toBeGreaterThan(0);
  });

  it('keeps the account tables off the signed-out role: no grant at all', () => {
    for (const table of ['google_accounts', 'calendar_feeds', 'hidden_messages', 'mood_board_shares', 'casting_tape_requests', 'guide_progress']) {
      expect(signedOut(lines, table), `${table} must hold no grant for anon or PUBLIC`).toEqual([]);
    }
  });

  it('keeps the profiles table unreadable to the signed-out role, as a whole table', () => {
    expect(grantsOf('anon').get('profiles')).not.toContain('SELECT');
    expect(grantsOf('PUBLIC').get('profiles') ?? []).not.toContain('SELECT');
  });

  it('counts a grant to PUBLIC, on the table or a column, as one a signed-out caller holds', () => {
    expect(signedOut(['grant table t PUBLIC SELECT', 'grant column t.c PUBLIC UPDATE', 'grant table tx anon DELETE'], 't')).toEqual(['SELECT', 'UPDATE']);
  });
});
