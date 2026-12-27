import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// A loaded project (`lib/os/types.ts` Project, straight from the `projects` row) carries its format in `project_type`. There is no `type`:
// a read of `project.type` is always undefined, so a pack's fields, script format and prompts silently fall back to film's. The hub and the
// projects list build their own view models with a `type` key (they map it from `project_type`), so those two files may read it.
const OWN_VIEW_MODEL = new Set(['app/(suite)/projects/page.tsx', 'app/(suite)/projects/[id]/page.tsx']);
// Fixed by the item editor's own PR (#1842); remove this line when it has merged.
const FIXED_ELSEWHERE = new Set(['components/film/EntityCard.tsx']);
const READ = /\b(?:project|activeProject|proj)\??\.type\b/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' || name === '.next' ? [] : sources(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('a project’s format is read from project_type', () => {
  it('no screen reads project.type, which no loader sets', () => {
    const offenders = ['app', 'components', 'lib'].flatMap(sources)
      .filter((f) => !OWN_VIEW_MODEL.has(f) && !FIXED_ELSEWHERE.has(f))
      .flatMap((f) => readFileSync(f, 'utf8').split('\n').flatMap((line, i) => (READ.test(line) ? [`${f}:${i + 1}`] : [])));
    expect(offenders).toEqual([]);
  });

  it('the reader knows what it is looking for', () => {
    expect(READ.test('format={project.type}')).toBe(true);
    expect(READ.test('activeProject?.type')).toBe(true);
    expect(READ.test('project.project_type')).toBe(false);
  });
});
