// Character arcs (4.8): an ordered timeline of beats per character, and named relationships.
// Tables public.character_arcs and public.character_relationships (migrations 20261127000410, ...420).
import { supabase } from '@/lib/supabase/client';
import type { Tables, TablesUpdate } from '@/lib/supabase/database.types';

export type ArcBeat = Tables<'character_arcs'>;
export type NamedRelationship = Tables<'character_relationships'>;

export const BEAT_STARTERS = ['Where they start', 'What shakes them', 'The turn', 'The low point', 'Where they end'] as const;
export const RELATIONSHIP_KINDS = ['Sibling', 'Parent', 'Child', 'Partner', 'Friend', 'Rival', 'Mentor', 'Employer', 'Enemy'] as const;

export const clean = (s: string, max: number): string | null => s.trim().slice(0, max) || null;

/** A character's beats in timeline order (position, then creation). */
export function beatsFor(beats: ArcBeat[], characterId: string): ArcBeat[] {
  return beats.filter((b) => b.character_id === characterId).sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
}

/** The position a new beat goes at: after the last one. */
export const nextPosition = (beats: ArcBeat[]) => (beats.length ? Math.max(...beats.map((b) => b.position)) + 1 : 0);

/** Swap a beat with its neighbour; returns the [id, position] writes, or [] at the edge. The two beats trade the positions they
 *  actually hold (positions have gaps after a delete). If they hold the same position (two added at once), the whole list is renumbered
 *  in the order shown, with the move applied, so nothing collides. */
export function moveBeat(ordered: ArcBeat[], id: string, dir: -1 | 1): Array<[string, number]> {
  const i = ordered.findIndex((b) => b.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ordered.length) return [];
  if (ordered[i].position !== ordered[j].position) return [[ordered[i].id, ordered[j].position], [ordered[j].id, ordered[i].position]];
  const next = ordered.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next.flatMap((b, k): Array<[string, number]> => (b.position === k ? [] : [[b.id, k]]));
}

/** Relationships that touch a character, from that character's side: who the other is and what they are to this one. */
export type RelView = { rel: NamedRelationship; otherId: string; outgoing: boolean };
export function relationshipsOf(rels: NamedRelationship[], characterId: string): RelView[] {
  return rels.flatMap((r): RelView[] => (r.character_id === characterId ? [{ rel: r, otherId: r.other_id, outgoing: true }] : r.other_id === characterId ? [{ rel: r, otherId: r.character_id, outgoing: false }] : []));
}

export async function listBeats(projectId: string): Promise<ArcBeat[]> {
  const { data, error } = await supabase.from('character_arcs').select('*').eq('project_id', projectId).order('position').order('created_at');
  if (error) throw new Error(error.message || 'Could not load the arcs');
  return data ?? [];
}

export async function addBeat(p: { projectId: string; characterId: string; userId: string; label: string; note?: string; sceneRef?: string; position: number }): Promise<ArcBeat> {
  const label = clean(p.label, 200);
  if (!label) throw new Error('Give the beat a name');
  const { data, error } = await supabase.from('character_arcs')
    .insert({ project_id: p.projectId, character_id: p.characterId, created_by: p.userId, label, note: clean(p.note ?? '', 1000), scene_ref: clean(p.sceneRef ?? '', 60), position: p.position })
    .select('*').single();
  if (error) throw new Error(error.message || 'Could not add the beat');
  return data;
}

export async function updateBeat(id: string, patch: { label?: string; note?: string; sceneRef?: string; position?: number }): Promise<ArcBeat> {
  const row: TablesUpdate<'character_arcs'> = {};
  if (patch.label !== undefined) {
    const label = clean(patch.label, 200);
    if (!label) throw new Error('Give the beat a name');
    row.label = label;
  }
  if (patch.note !== undefined) row.note = clean(patch.note, 1000);
  if (patch.sceneRef !== undefined) row.scene_ref = clean(patch.sceneRef, 60);
  if (patch.position !== undefined) row.position = patch.position;
  const { data, error } = await supabase.from('character_arcs').update(row).eq('id', id).select('*').single();
  if (error) throw new Error(error.message || 'Could not save the beat');
  return data;
}

export async function deleteBeat(id: string): Promise<void> {
  const { error } = await supabase.from('character_arcs').delete().eq('id', id);
  if (error) throw new Error(error.message || 'Could not remove the beat');
}

export async function listRelationships(projectId: string): Promise<NamedRelationship[]> {
  const { data, error } = await supabase.from('character_relationships').select('*').eq('project_id', projectId).order('created_at');
  if (error) throw new Error(error.message || 'Could not load the relationships');
  return data ?? [];
}

export async function saveRelationship(p: { projectId: string; characterId: string; otherId: string; userId: string; kind: string; note?: string }): Promise<NamedRelationship> {
  const kind = clean(p.kind, 60);
  if (!kind) throw new Error('Say what they are to each other');
  if (p.characterId === p.otherId) throw new Error('A character cannot be related to themselves');
  // One relationship per pair, whichever way it was written: update the existing row (either direction) instead of adding a mirror.
  const existing = await supabase.from('character_relationships').select('id')
    .eq('project_id', p.projectId)
    .or(`and(character_id.eq.${p.characterId},other_id.eq.${p.otherId}),and(character_id.eq.${p.otherId},other_id.eq.${p.characterId})`)
    .limit(1).maybeSingle();
  if (existing.error) throw new Error(existing.error.message || 'Could not save the relationship');
  const fields = { kind, note: clean(p.note ?? '', 500) };
  const { data, error } = existing.data
    ? await supabase.from('character_relationships').update(fields).eq('id', existing.data.id).select('*').single()
    : await supabase.from('character_relationships').insert({ project_id: p.projectId, character_id: p.characterId, other_id: p.otherId, created_by: p.userId, ...fields }).select('*').single();
  if (error) throw new Error(error.message || 'Could not save the relationship');
  return data;
}

export async function deleteRelationship(id: string): Promise<void> {
  const { error } = await supabase.from('character_relationships').delete().eq('id', id);
  if (error) throw new Error(error.message || 'Could not remove the relationship');
}
