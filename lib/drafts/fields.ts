// Field editors for a drafted change (BACKLOG 3.88 slice 17), from the sandbox registry's columns. Pure: which kind of
// editor each column gets, and which columns an insert or an update may set.
import type { RegistryColumn, RegistryTable } from './api';

export type FieldKind = 'choice' | 'date' | 'number' | 'long' | 'text' | 'id';

const NUMBER = new Set(['x', 'y', 'w', 'z', 'sort_order', 'day_number']);
const DATE = new Set(['shoot_date']);
const LONG = new Set(['note', 'notes', 'fields']);

export function fieldKind(c: Pick<RegistryColumn, 'name' | 'allowed'>): FieldKind {
  if (c.allowed?.length) return 'choice';
  if (DATE.has(c.name)) return 'date';
  if (NUMBER.has(c.name)) return 'number';
  if (c.name.endsWith('_id') || c.name.endsWith('_entity')) return 'id';
  if (LONG.has(c.name)) return 'long';
  return 'text';
}

/** The columns a change of this kind may set: insertable ones on an add, updatable ones on a change. */
export function editableColumns(t: Pick<RegistryTable, 'columns'>, op: 'insert' | 'update'): RegistryColumn[] {
  return t.columns.filter((c) => (op === 'insert' ? c.insertable : c.updatable));
}

/** A typed value back to what the column takes: numbers as numbers, empty text as null. */
export function fromInput(kind: FieldKind, raw: string): unknown {
  if (kind === 'number') return raw.trim() === '' ? null : Number(raw);
  if (raw.trim() === '') return null;
  return raw;
}
