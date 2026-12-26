import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The Realtime publication and the app's listeners must agree. A published table nobody listens to still costs the
// database: every write to it is decoded and checked for subscribers (the scripts row, saved every few seconds while
// someone writes, was the heaviest). A listener on a table that is not published hears nothing, silently (the bible
// and casting gap of 2026-12-07). The publication is read from the schema fingerprint, which CI checks against the
// migrations.

const root = join(__dirname, '..', '..');

function published(): string[] {
  return readFileSync(join(root, 'supabase', 'schema.fingerprint'), 'utf8')
    .split('\n')
    .filter((line) => line.startsWith('realtime public.'))
    .map((line) => line.slice('realtime public.'.length).trim());
}

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sources(path, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

/** Tables named where the app listens: a `table: '…'` option, a list of tables looped over, or a table-to-key map. */
function listened(): Set<string> {
  const names = new Set<string>();
  for (const file of ['app', 'components', 'lib'].flatMap((d) => sources(join(root, d)))) {
    const text = readFileSync(file, 'utf8');
    if (!text.includes('postgres_changes') && !text.includes('useLiveRows')) continue;
    for (const m of text.matchAll(/table:\s*'([a-z_]+)'/g)) names.add(m[1]);
    for (const m of text.matchAll(/of \[([^\]]+)\]/g)) for (const t of m[1].matchAll(/'([a-z_]+)'/g)) names.add(t[1]);
    // The project's facts channel loops over this list (lib/os/liveFacts.ts).
    const facts = text.match(/FACT_TABLES[^=]*=\s*\[([^\]]+)\]/);
    if (facts) for (const m of facts[1].matchAll(/'([a-z_]+)'/g)) names.add(m[1]);
    const map = text.match(/TABLE_TO_KEY[^=]*=\s*\{([^}]+)\}/);
    if (map) for (const m of map[1].matchAll(/([a-z_]+):/g)) names.add(m[1]);
  }
  return names;
}

describe('the Realtime publication', () => {
  it('publishes only tables the app listens to', () => {
    const heard = listened();
    expect(published().filter((t) => !heard.has(t))).toEqual([]);
  });

  it('publishes every table the app listens to', () => {
    const pub = new Set(published());
    expect([...listened()].filter((t) => !pub.has(t)).sort()).toEqual([]);
  });
});
