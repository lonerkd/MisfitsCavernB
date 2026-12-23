// The rows behind open entity kinds (`project_items`, migration 20261206000100): one thing a project keeps that is not a scene,
// character, place or day, with its own fields. The pure side (kinds, fields, checks) is `lib/os/kinds.ts`.

import { supabase } from '@/lib/supabase/client';
import { useLiveRows } from '@/lib/studio/live';
import { toFields, type Fields } from '@/lib/os/kinds';
import type { IntakeProposal } from '@/lib/os/intake';

export type ProjectItem = { id: string; project_id: string; kind: string; label: string; fields: Fields; sort_order: number; created_by: string | null; updated_at: string };

const COLUMNS = 'id, project_id, kind, label, fields, sort_order, created_by, updated_at';
type Raw = Omit<ProjectItem, 'fields'> & { fields: unknown };
const read = (r: Raw): ProjectItem => ({ ...r, fields: toFields(r.fields) });

export async function listItems(projectId: string): Promise<ProjectItem[]> {
  const { data, error } = await supabase.from('project_items').select(COLUMNS).eq('project_id', projectId).order('sort_order').order('created_at');
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as Raw[]).map(read);
}

/** Add an item. Returns it, or an error message. */
export async function addItem(projectId: string, kind: string, label: string, fields: Fields = {}, sort_order = 0): Promise<{ item: ProjectItem } | { error: string }> {
  const { data, error } = await supabase.from('project_items').insert({ project_id: projectId, kind, label: label.trim(), fields, sort_order }).select(COLUMNS).single();
  if (error) return { error: error.message };
  return { item: read(data as unknown as Raw) };
}

/**
 * Create what a script proposed (guests, interviews) and link each to the scenes it speaks in. Items go in one request, links in a
 * second, so a failure of the second leaves the items (they are real and can be linked by hand) and says so.
 * Returns the new items, or an error message.
 */
export async function addProposals(projectId: string, proposals: IntakeProposal[], firstOrder = 0): Promise<{ items: ProjectItem[] } | { error: string }> {
  if (proposals.length === 0) return { items: [] };
  const rows = proposals.map((p, i) => ({ project_id: projectId, kind: p.kind, label: p.label, fields: p.fields, sort_order: firstOrder + i }));
  const { data, error } = await supabase.from('project_items').insert(rows).select(COLUMNS);
  if (error) return { error: error.message };
  const items = ((data ?? []) as unknown as Raw[]).map(read);
  const links = proposals.flatMap((p) => {
    const made = items.find((i) => i.kind === p.kind && i.label === p.label);
    return made ? p.sceneIds.map((sceneId) => ({ project_id: projectId, from_entity: made.id, to_entity: sceneId, kind: 'about' })) : [];
  });
  if (links.length) {
    const { error: linkError } = await supabase.from('links').upsert(links, { onConflict: 'from_entity,to_entity,kind', ignoreDuplicates: true });
    if (linkError) return { error: `They were added, but linking them to their scenes failed: ${linkError.message}` };
  }
  return { items };
}

/** Change an item's label and fields. Returns an error message, or null. */
export async function saveItem(id: string, patch: { label?: string; fields?: Fields; sort_order?: number }): Promise<string | null> {
  const body: { label?: string; fields?: Fields; sort_order?: number } = {};
  if (patch.label !== undefined) body.label = patch.label.trim();
  if (patch.fields !== undefined) body.fields = patch.fields;
  if (patch.sort_order !== undefined) body.sort_order = patch.sort_order;
  // RLS filters an update the caller may not make to zero rows without an error, so ask for the row back.
  const { data, error } = await supabase.from('project_items').update(body).eq('id', id).select('id');
  if (error) return error.message;
  if (!data?.length) return 'That is not here any more, or you cannot change it.';
  return null;
}

/** Remove an item (its creator, or someone who shapes the project). Returns an error message, or null. */
export async function removeItem(id: string): Promise<string | null> {
  const { data, error } = await supabase.from('project_items').delete().eq('id', id).select('id');
  if (error) return error.message;
  if (!data?.length) return 'Only the person who added it, or someone who shapes the project, can remove it.';
  return null;
}

export function useItems(projectId: string | null) {
  return useLiveRows<ProjectItem>({
    scope: projectId, table: 'project_items', filter: `project_id=eq.${projectId}`,
    load: () => listItems(projectId!), keyOf: (x) => String(x.id),
    sort: (a, b) => a.sort_order - b.sort_order || a.label.localeCompare(b.label),
  });
}
