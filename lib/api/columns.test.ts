import { describe, expect, it } from 'vitest';
import { FORBIDDEN_COLUMNS, READ_COLUMNS, columnsOf, type ReadTable } from './columns';
import { ENTITY_ROW_TABLE, entityTable } from './entity-tables';

describe('the columns the API reads', () => {
  it('no list names a forbidden column', () => {
    for (const t of Object.keys(READ_COLUMNS) as ReadTable[]) {
      for (const c of columnsOf(t)) expect(FORBIDDEN_COLUMNS as readonly string[], `${t}.${c}`).not.toContain(c);
    }
  });

  it('every list reads the id, and every entity table has a list', () => {
    for (const t of Object.keys(READ_COLUMNS) as ReadTable[]) expect(columnsOf(t)[0]).toBe('id');
    for (const t of Object.values(ENTITY_ROW_TABLE)) if (t) expect(READ_COLUMNS).toHaveProperty(t);
  });

  it('open kinds read from project_items, and a deliverable has no row', () => {
    expect(entityTable('episode')).toBe('project_items');
    expect(entityTable('scene')).toBe('scenes');
    expect(entityTable('deliverable')).toBeNull();
  });
});
