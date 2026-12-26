#!/usr/bin/env node
// Writes the per-table agent layer into a migration (BACKLOG 3.88 slice 9; owner decision O5).
//
//   node scripts/gen-agent-scope.mjs supabase/migrations/<stamp>_agent_scope.sql          write the block
//   node scripts/gen-agent-scope.mjs supabase/migrations/<stamp>_agent_scope.sql --check  exit 1 if it is stale
//   node scripts/gen-agent-scope.mjs --print                                              print the block only
//
// The migration must hold the two marker lines from lib/api/agent-scope-sql.ts where the block goes. The tables are
// read from the local stack (public tables with RLS on, the same list production has once main's migrations are
// applied), so run `npm run db:reset` first. The block is literal SQL: the drift check compares it like any other.
// Needs Node 22.18 or later (it imports the TypeScript modules directly).
import fs from 'node:fs';
import pg from 'pg';

const { renderAgentScope, placeAgentScope } = await import('../lib/api/agent-scope-sql.ts');
const { TABLE_SCOPES } = await import('../lib/api/table-scopes.ts');

const args = process.argv.slice(2);
const check = args.includes('--check');
const print = args.includes('--print');
const file = args.find((a) => !a.startsWith('--'));
if (!print && !file) {
  console.error('usage: node scripts/gen-agent-scope.mjs <migration.sql> [--check] | --print');
  process.exit(2);
}

const db = new pg.Client({ connectionString: process.env.SUPABASE_DB_URL_LOCAL || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' });
await db.connect();
const { rows } = await db.query(
  `select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity order by 1`,
);
await db.end();

const block = renderAgentScope(rows.map((r) => r.name), TABLE_SCOPES);
if (print) {
  process.stdout.write(block + '\n');
  process.exit(0);
}
const before = fs.readFileSync(file, 'utf8');
const after = placeAgentScope(before, block);
if (check) {
  if (after !== before) {
    console.error(`${file}: the agent scope block is stale. Run: node scripts/gen-agent-scope.mjs ${file}`);
    process.exit(1);
  }
  console.log(`${file}: the agent scope block matches lib/api/table-scopes.ts (${rows.length} tables).`);
} else {
  fs.writeFileSync(file, after);
  console.log(`${file}: wrote the agent scope block for ${rows.length} tables.`);
}
