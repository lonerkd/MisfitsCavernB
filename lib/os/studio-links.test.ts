import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveStudioAddress } from './studio-tabs';
import { studioAddressHref, resolveStudioPath } from './studio-paths';

// 3.75 item 3b: the suite still builds `/studio?tab=…&view=…&section=…` by hand in a few dozen places (the split layouts parse them, a
// search hit carries `card=`, a notification keeps the address it was sent with). They keep working because the page resolves the query
// address, and a link to a tool also has a short path that reads back to the same place. This reads every such literal in the source and
// holds both: none of them lands somewhere the address does not name, and the short form of each is the same place.
const ROOTS = ['app', 'components', 'lib'];
const walk = (dir: string, out: string[] = []): string[] => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(f) && !/\.test\./.test(f)) out.push(p);
  }
  return out;
};

interface Found { file: string; tab: string; view: string | null; section: string | null }
function literals(): Found[] {
  const found: Found[] = [];
  for (const root of ROOTS) for (const file of walk(root)) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/\/studio\?((?:[a-z]+=[A-Za-z0-9_\-]+&?|project=\$\{[^}]*\}&?)+)/g)) {
      const q = new URLSearchParams(m[1].replace(/project=\$\{[^}]*\}&?/, ''));
      const tab = q.get('tab');
      if (tab) found.push({ file, tab, view: q.get('view'), section: q.get('section') });
    }
  }
  return found;
}

describe('the query addresses the suite builds by hand', () => {
  const all = literals();

  it('are found (the scan is not empty)', () => {
    expect(all.length).toBeGreaterThan(25);
  });

  it('each land on the tool they name, or on the one the Studio moved it to', () => {
    for (const f of all) {
      const r = resolveStudioAddress(f.tab, f.view, f.section);
      // A tab the address names is kept (the old ones, scenes, pitch and promos, are sections now); a view or section it names survives
      // unless the Studio moved that tool, in which case the resolved address is a real tool of some section.
      expect(['overview', 'story', 'library', 'production', 'post', 'share'], `${f.file}: ?tab=${f.tab}`).toContain(r.tab);
      if (f.view && r.tab === 'production') expect(r.view, `${f.file}: ?view=${f.view}`).toBe(f.view);
    }
  });

  it('have a short path that reads back to the same place when they name a tool', () => {
    for (const f of all) {
      const r = resolveStudioAddress(f.tab, f.view, f.section);
      const href = studioAddressHref({ tab: r.tab, ...(r.view ? { view: r.view } : {}), ...(r.section ? { section: r.section } : {}) });
      if (!href.startsWith('/studio/')) continue; // a tab with no single tool keeps the query form
      const [, , sectionSlug, toolSlugPart] = href.split('?')[0].split('/');
      const back = resolveStudioPath(sectionSlug, toolSlugPart ?? null);
      expect(back, `${f.file}: ${href}`).not.toBeNull();
      expect(back!.tab).toBe(r.tab);
      expect(back!.view ?? null).toBe(r.view ?? null);
      expect(back!.section ?? null).toBe(r.section ?? null);
    }
  });
});
