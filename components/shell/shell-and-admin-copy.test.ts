import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// 3.89 copy audit, batches 4 (shell, settings, projects, world) and 5 (admin): an error says what to do next and prose uses
// no em dash (design-language.md, copy rules). Comments and console logs are not read by a person; a lone "—" shown for an
// empty value is not prose. Admin toasts of the form `Could not X: ${error}` carry the reason and are left as they are.
const root = process.cwd();
const read = (f: string) => readFileSync(join(root, f), 'utf8');
const prose = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l) && !l.includes('console.')).join('\n');
const FILES = [
  'components/projects/AnnouncementBox.tsx', 'components/world/WorldEditor.tsx', 'components/settings/KeymapSettings.tsx',
  'app/(suite)/projects/[id]/page.tsx', 'app/(suite)/projects/page.tsx',
  'app/(suite)/admin/reports/page.tsx', 'app/(suite)/admin/analytics/page.tsx', 'app/(suite)/admin/users/page.tsx',
  'app/(suite)/admin/audit-logs/page.tsx', 'app/(suite)/admin/hub/page.tsx', 'app/(suite)/admin/errors/page.tsx', 'app/(suite)/admin/health/page.tsx',
];

describe('shell, projects, world and admin: copy', () => {
  it('no fallback message stops at "Could not …" with nothing after it', () => {
    for (const f of FILES) expect(prose(read(f)).match(/'Could not [^'.]*\.?'/g) ?? [], f).toEqual([]);
  });
  it('prose uses no em dash', () => {
    for (const f of FILES) {
      const lines = prose(read(f)).split('\n').filter((l) => l.includes('—') && !/['"`>]—['"`<]/.test(l) && !/\?\? '—'/.test(l));
      expect(lines, f).toEqual([]);
    }
  });
  it('the key strings say what to do', () => {
    expect(read('components/settings/KeymapSettings.tsx')).toContain('change a key again to try once more.');
    expect(read('app/(suite)/projects/[id]/page.tsx')).toContain("'Could not copy. Copy the link yourself: '");
    expect(read('app/(suite)/projects/page.tsx')).toContain("'An archived project does. Look under Archived.'");
    expect(read('app/(suite)/admin/analytics/page.tsx')).toContain('Reload the page to try again.');
  });
});
