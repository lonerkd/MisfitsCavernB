import { describe, expect, it } from 'vitest';
import { writableFor } from './handlers/registry';
import type { RegistryTable } from './registry';

const t = (table: string, write_scope: string, over: Partial<RegistryTable> = {}): RegistryTable => ({
  table, tool: 'x', label: table, read_scope: 'a.read', write_scope, ops: ['insert'], always_review: false, row_scoped: false, propose_only: false,
  columns: [{ name: 'a', label: 'a', insertable: true, updatable: false, allowed: null }, { name: 'id', label: null, insertable: false, updatable: false, allowed: null }], ...over,
});

describe('what a caller may change', () => {
  it('gives a person every table and an agent only its granted write scopes', () => {
    const reg = [t('scenes', 'script.write'), t('media', 'library.write'), t('drafts', 'x.write', { propose_only: true })];
    expect(writableFor(reg, null).map((x) => x.table)).toEqual(['scenes', 'media']);
    expect(writableFor(reg, new Set(['library.write'])).map((x) => x.table)).toEqual(['media']);
  });
  it('lists only columns that can be written', () => {
    expect(writableFor([t('scenes', 's.write')], null)[0].columns.map((c) => c.name)).toEqual(['a']);
  });
});
