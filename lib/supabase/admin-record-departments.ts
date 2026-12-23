// Admin writes to the record-type → department map
// (public.production_record_departments). RLS: everyone reads, only an admin writes.

import { supabase } from './client';
import type { DepartmentRow } from '@/lib/admin/record-departments';

/** Every pair. Throws on failure. */
export async function listRecordDepartments(): Promise<DepartmentRow[]> {
  const { data, error } = await supabase.from('production_record_departments').select('kind, department');
  if (error) throw error;
  return data ?? [];
}

/** Let a department write a record type. Returns an error message, or null. */
export async function addRecordDepartment(row: DepartmentRow): Promise<string | null> {
  const { error } = await supabase.from('production_record_departments').insert(row);
  return error ? error.message : null;
}

/** Take a record type away from a department. Returns an error message, or null. */
export async function removeRecordDepartment(row: DepartmentRow): Promise<string | null> {
  const { data, error } = await supabase.from('production_record_departments').delete().eq('kind', row.kind).eq('department', row.department).select('kind');
  if (error) return error.message;
  return data?.length ? null : 'nothing changed: it is gone, or you are not an admin';
}
