import { describe, expect, it } from 'vitest';
import { PRINT_SUITE, PRINT_SUITE_GROUPS, PRINT_SUITE_HREF, printSuiteByGroup } from './suite';
import { RECORD_PRINT } from '@/lib/studio/records-print';

describe('print suite catalogue', () => {
  it('keeps ScriptOS and the call sheet local, everything else routed', () => {
    const local = PRINT_SUITE.filter((e) => e.local);
    expect(local.map((e) => e.id).sort()).toEqual(['call-sheet', 'change-list', 'change-report', 'sides']);
    expect(local.filter((e) => e.local === 'scriptos').every((e) => e.href === '/editor')).toBe(true);
    expect(PRINT_SUITE.filter((e) => !e.local).every((e) => e.href.startsWith('/studio?'))).toBe(true);
  });

  it('catalogues every live record tool exactly once, no retired kinds', () => {
    const live = Object.entries(RECORD_PRINT).filter(([, s]) => !s.retired).length;
    expect(PRINT_SUITE.filter((e) => e.id.startsWith('records:'))).toHaveLength(live);
    const ids = PRINT_SUITE.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('groups in the order of the work and the hub has an address', () => {
    expect(printSuiteByGroup().map((g) => g.group)).toEqual([...PRINT_SUITE_GROUPS]);
    expect(PRINT_SUITE_HREF).toBe('/studio?tab=production&section=print');
    expect(PRINT_SUITE.every((e) => e.formats.includes('Print / PDF'))).toBe(true);
  });
});
