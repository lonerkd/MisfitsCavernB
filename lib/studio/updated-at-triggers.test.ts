import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The offline write queue (lib/offline/write-queue.ts) sends a queued edit with `updated_at=lte.<when it was made>`, so
// a row changed online since is kept and the offline change refused with a notice. That only works when the row's
// `updated_at` moves on every change. A table with the column and no trigger that bumps it is invisible to the guard
// unless every writer remembers to set the column itself, and several do not (found 2026-12-10, backlog 3.65).
// This keeps the schema fingerprint honest: every public table with `updated_at` has a BEFORE UPDATE trigger running a
// function that sets it, or is named below with the reason it does not need one.

const root = join(__dirname, '..', '..');

/** One writer, one person's own row, or a row the database itself maintains: there is no second, newer change to miss. */
const EXEMPT: Record<string, string> = {
  discord_integrations: 'one connection per account, written by its owner',
  entities: 'maintained by internal.entity_sync from the source row',
  google_accounts: 'one connection per account, written by its owner or the server',
  google_tokens: 'server-side tokens, never queued',
  reading_memory: 'a private per-person count',
  spotify_connections: 'one connection per account, written by its owner',
  writing_days: 'a person’s own day, written by them',
};

const fingerprint = readFileSync(join(root, 'supabase', 'schema.fingerprint'), 'utf8').split('\n');

/** Functions (unqualified name) whose body assigns NEW.updated_at, read from every migration. */
function bumpers(): Set<string> {
  const dir = join(root, 'supabase', 'migrations');
  const names = new Set<string>();
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql'))) {
    const text = readFileSync(join(dir, file), 'utf8');
    // The body is the dollar-quoted block that follows the signature's own attributes (no `;` or `$` between them), so
    // a function can never borrow the next function's body. A bump is a statement that assigns the column (`:=` or `=` starting a line), not a comparison inside an `if`.
    for (const m of text.matchAll(/create\s+(?:or\s+replace\s+)?function\s+([\w."]+)\s*\([^)]*\)[^;$]*?\bas\s+(\$\w*\$)([\s\S]*?)\2/gi)) {
      const name = m[1].replace(/"/g, '').split('.').pop() as string;
      if (/(?:^|;)[ \t]*new\.updated_at[ \t]*:?=/im.test(m[3])) names.add(name);
      else names.delete(name);
    }
  }
  return names;
}

const tablesWithUpdatedAt = [...new Set(
  fingerprint.filter((l) => /^column [a-z_0-9]+\.updated_at /.test(l)).map((l) => l.split(' ')[1].split('.')[0]),
)].sort();

const BUMPING = bumpers();

function bumped(table: string): boolean {
  return fingerprint.some((l) => {
    // Every change counts: a BEFORE trigger on UPDATE, not limited to some columns (`UPDATE OF`) or rows (`WHEN`).
    const m = l.match(/^trigger CREATE TRIGGER \S+ (BEFORE [A-Z ,]*UPDATE[A-Z ,]*?) ON public\.([a-z_0-9]+) FOR EACH ROW (?:WHEN .* )?EXECUTE FUNCTION ([\w.]+)\(\)$/);
    return !!m && m[2] === table && !/ UPDATE OF /.test(l) && !/ WHEN /.test(l) && BUMPING.has(m[3].split('.').pop() as string);
  });
}

describe('updated_at moves on every change', () => {
  it('sees the tables and the bumping functions it is checking', () => {
    expect(tablesWithUpdatedAt.length).toBeGreaterThan(30);
    expect(BUMPING.has('update_updated_at')).toBe(true);
    expect(BUMPING.has('ad_touch_updated_at')).toBe(true);
  });

  it('has a bumping trigger on every table with the column, or a named reason not to', () => {
    const missing = tablesWithUpdatedAt.filter((t) => !bumped(t) && !(t in EXEMPT));
    expect(missing, `tables with updated_at and no trigger that sets it: ${missing.join(', ')}`).toEqual([]);
  });

  it('does not exempt a table that now has the trigger, or one that has no column', () => {
    for (const t of Object.keys(EXEMPT)) {
      expect(tablesWithUpdatedAt, `${t} is exempt but has no updated_at column`).toContain(t);
      expect(bumped(t), `${t} has a bumping trigger now: drop it from EXEMPT`).toBe(false);
    }
  });
});
