// Admin writes to the budget templates (public.budget_templates). RLS: anyone
// signed in reads (lib/supabase/budget-templates), only an admin writes.

import { supabase } from './client';
import type { TemplateInput } from '@/lib/admin/template-check';
import type { Json } from './database.types';

const NOT_ADMIN = 'nothing changed: it is gone, or you are not an admin';

/** Add a template at the end of the list. Returns an error message, or null. */
export async function addTemplate(t: TemplateInput, sortOrder: number): Promise<string | null> {
  const { error } = await supabase.from('budget_templates').insert({ name: t.name, description: t.description, lines: t.lines as unknown as Json[], sort_order: sortOrder });
  return error ? error.message : null;
}

/** Change a template. Budgets already started from it keep their lines. Returns an error message, or null. */
export async function saveTemplate(id: string, t: TemplateInput): Promise<string | null> {
  const { data, error } = await supabase.from('budget_templates').update({ name: t.name, description: t.description, lines: t.lines as unknown as Json[] }).eq('id', id).select('id');
  if (error) return error.message;
  return data?.length ? null : NOT_ADMIN;
}

/** Remove a template. Budgets already started from it keep their lines. Returns an error message, or null. */
export async function removeTemplate(id: string): Promise<string | null> {
  const { data, error } = await supabase.from('budget_templates').delete().eq('id', id).select('id');
  if (error) return error.message;
  return data?.length ? null : NOT_ADMIN;
}
