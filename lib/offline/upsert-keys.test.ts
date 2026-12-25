// The offline queue only knows which row an upsert is for from `id` or from `onConflict`. One that names neither is sent
// unchecked, so an older offline change overwrites a newer online one (BACKLOG 4.13).
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Tables keyed on something other than `id` that carry `updated_at`, and are written from the browser. */
const KEYED: Record<string, string> = { worlds: 'project_id', story_interviews: 'project_id', character_cards: 'character_id', project_brief: 'project_id,question', deliverables: 'script_id', script_metadata: 'script_id', guide_progress: 'user_id,project_id', writing_days: 'user_id,day', brain_decisions: 'project_id,need_id,user_id' };

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [join(dir, e.name)] : []);

function unnamed(): string[] {
  const out: string[] = [];
  for (const file of ['lib', 'components', 'app'].flatMap(files)) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/\.from\(\s*'(\w+)'\s*\)\s*\.upsert\(/g)) {
      if (!(m[1] in KEYED)) continue;
      let i = m.index + m[0].length;
      for (let depth = 1; i < src.length && depth; i++) depth += src[i] === '(' ? 1 : src[i] === ')' ? -1 : 0;
      if (!src.slice(m.index, i).includes('onConflict')) out.push(`${file}: ${m[1]}`);
    }
  }
  return out;
}

describe('upserts the offline queue has to check', () => {
  it('name the key they are matched on', () => {
    expect(unnamed()).toEqual([]);
  });
});
