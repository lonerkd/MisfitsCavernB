// Character arcs (4.8): an ordered timeline of beats per character, and named relationships.
// Tables public.character_arcs and public.character_relationships (migrations 20261127000410, ...420).
import { supabase } from '@/lib/supabase/client';
import type { Tables, TablesUpdate } from '@/lib/supabase/database.types';

export type ArcBeat = Tables<'character_arcs'>;
export type NamedRelationship = Tables<'character_relationships'>;

export const BEAT_STARTERS = ['Where they start', 'What shakes them', 'The turn', 'The low point', 'Where they end'] as const;
export const RELATIONSHIP_KINDS = ['Sibling', 'Parent', 'Child', 'Partner', 'Friend', 'Rival', 'Mentor', 'Employer', 'Enemy'] as const;

/** The scene a typed reference names: the one whose label (or number) it is, and only when exactly one does (branched scripts repeat numbers, and those stay unlinked). */
export function matchSceneRef(scenes: ReadonlyArray<{ id: string; scene_label: string | null; scene_number: number }>, ref: string | null): string | null {
  const name = (ref ?? '').trim();
  if (!name) return null;
  const hit = scenes.filter((s) => (s.scene_label ?? String(s.scene_number)) === name);
  return hit.length === 1 ? hit[0].id : null;
}

/** The id of the scene a reference names in this project, or null (the text stays as the label either way). */
export async function sceneIdForRef(projectId: string, ref: string | null): Promise<string | null> {
  if (!ref) return null;
  const numeric = /^\d+$/.test(ref) ? `,scene_number.eq.${ref}` : '';
  const { data, error } = await supabase.from('scenes').select('id, scene_label, scene_number').eq('project_id', projectId).or(`scene_label.eq.${JSON.stringify(ref)}${numeric}`);
  if (error) throw new Error(error.message || 'Could not look up the scene');
  return matchSceneRef(data ?? [], ref);
}

export const clean = (s: string, max: number): string | null => s.trim().slice(0, max) || null;

/** A character's beats in timeline order (position, then creation). */
export function beatsFor(beats: ArcBeat[], characterId: string): ArcBeat[] {
  return beats.filter((b) => b.character_id === characterId).sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
}

/**
 * The scene a beat names, as it reads now: the linked scene's current label when the link resolves (so a renumbered scene
 * reads right), else the text typed with the beat. Empty when the beat names no scene.
 */
export function arcSceneText(beat: Pick<ArcBeat, 'scene_id' | 'scene_ref'>, labels?: ReadonlyMap<string, string>): string {
  const linked = beat.scene_id ? labels?.get(beat.scene_id) : undefined;
  return linked ?? (beat.scene_ref ?? '').trim();
}

/**
 * For each scene, the arc beats that name it by id, in timeline order, with the character each belongs to: what the scene's
 * passport counts. Beats whose link was never resolved (typed text only) are left out, never guessed from the text.
 */
export function arcBeatsByScene<B extends Pick<ArcBeat, 'id' | 'label' | 'scene_id' | 'position'>>(beats: ReadonlyArray<B>): Map<string, B[]> {
  const out = new Map<string, B[]>();
  for (const b of [...beats].sort((x, y) => x.position - y.position)) {
    if (!b.scene_id) continue;
    out.set(b.scene_id, [...(out.get(b.scene_id) ?? []), b]);
  }
  return out;
}

/** The position a new beat goes at: after the last one. */
export const nextPosition = (beats: ArcBeat[]) => (beats.length ? Math.max(...beats.map((b) => b.position)) + 1 : 0);

/** Swap a beat with its neighbour; returns the [id, position] writes, or [] at the edge. When every beat holds its own position the two
 *  trade the positions they hold (positions have gaps after a delete). If any two beats share a position (added at once) the whole list is
 *  renumbered in the order shown, with the move applied, so no tie is left to fall back on creation time. */
export function moveBeat(ordered: ArcBeat[], id: string, dir: -1 | 1): Array<[string, number]> {
  const i = ordered.findIndex((b) => b.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ordered.length) return [];
  if (new Set(ordered.map((b) => b.position)).size === ordered.length) return [[ordered[i].id, ordered[j].position], [ordered[j].id, ordered[i].position]];
  const next = ordered.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next.flatMap((b, k): Array<[string, number]> => (b.position === k ? [] : [[b.id, k]]));
}

/** Relationships that touch a character, from that character's side: who the other is and what they are to this one. */
export type RelView = { rel: NamedRelationship; otherId: string; outgoing: boolean };
export function relationshipsOf(rels: NamedRelationship[], characterId: string): RelView[] {
  return rels.flatMap((r): RelView[] => (r.character_id === characterId ? [{ rel: r, otherId: r.other_id, outgoing: true }] : r.other_id === characterId ? [{ rel: r, otherId: r.character_id, outgoing: false }] : []));
}

/** How a named relationship reads from one character's card: what they are to the other, and what the other is to them when that was said. */
export function relationshipReading(r: RelView, name: string, otherName: string): { main: string; back: string | null } {
  const { rel, outgoing } = r;
  const theirs = outgoing ? rel.kind : rel.kind_back;   // what this character is to the other
  const others = outgoing ? rel.kind_back : rel.kind;   // what the other is to this character
  if (theirs) return { main: `${theirs} · ${otherName}`, back: others ? `${otherName} is ${others.toLowerCase()} to ${name}` : null };
  return { main: `Named by ${otherName} as ${rel.kind.toLowerCase()}`, back: null };
}

export async function listBeats(projectId: string): Promise<ArcBeat[]> {
  const { data, error } = await supabase.from('character_arcs').select('*').eq('project_id', projectId).order('position').order('created_at');
  if (error) throw new Error(error.message || 'Could not load the arcs');
  return data ?? [];
}

export async function addBeat(p: { projectId: string; characterId: string; userId: string; label: string; note?: string; sceneRef?: string; position: number }): Promise<ArcBeat> {
  const label = clean(p.label, 200);
  if (!label) throw new Error('Give the beat a name');
  const sceneRef = clean(p.sceneRef ?? '', 60);
  const scene_id = await sceneIdForRef(p.projectId, sceneRef);
  const { data, error } = await supabase.from('character_arcs')
    .insert({ project_id: p.projectId, character_id: p.characterId, created_by: p.userId, label, note: clean(p.note ?? '', 1000), scene_ref: sceneRef, scene_id, position: p.position })
    .select('*').single();
  if (error) throw new Error(error.message || 'Could not add the beat');
  forgetLinkedArcBeats();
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
  if (patch.sceneRef !== undefined) {
    row.scene_ref = clean(patch.sceneRef, 60);
    const { data: own, error: ownErr } = await supabase.from('character_arcs').select('project_id').eq('id', id).single();
    if (ownErr) throw new Error(ownErr.message || 'Could not save the beat');
    row.scene_id = await sceneIdForRef(own.project_id, row.scene_ref);
  }
  if (patch.position !== undefined) row.position = patch.position;
  const { data, error } = await supabase.from('character_arcs').update(row).eq('id', id).select('*').single();
  if (error) throw new Error(error.message || 'Could not save the beat');
  forgetLinkedArcBeats();
  return data;
}

/** Apply a move's new positions in one write (`set_arc_positions`): all of them land, or none do. */
export async function setBeatPositions(moves: Array<[string, number]>): Promise<void> {
  if (!moves.length) return;
  const { error } = await supabase.rpc('set_arc_positions', { p_ids: moves.map(([id]) => id), p_positions: moves.map(([, pos]) => pos) });
  if (error) throw new Error(error.code === '42501' ? 'You cannot change the characters of this project' : error.message || 'Could not move the beat');
}

export async function deleteBeat(id: string): Promise<void> {
  // A delete that row security filters out returns no error and no rows: say so, instead of looking like it worked.
  const { data, error } = await supabase.from('character_arcs').delete().eq('id', id).select('id');
  if (error) throw new Error(error.message || 'Could not remove the beat');
  if (!data?.length) throw new Error('You cannot change the characters of this project');
  forgetLinkedArcBeats();
}

/** An arc beat linked to a scene by id, with the name of the character whose arc it is. */
export interface LinkedArcBeat { id: string; label: string; scene_id: string; position: number; character: string }

// Every scene passport on a page asks for the same project's linked beats: one read answers them all for a few seconds, and
// any write of a beat here forgets it, so the next passport reads the change.
const LINKED_TTL_MS = 10_000;
const linkedCache = new Map<string, { at: number; read: Promise<LinkedArcBeat[]> }>();
export function forgetLinkedArcBeats(): void { linkedCache.clear(); }

/** The project's arc beats that name a scene by id (`character_arcs.scene_id`), with each beat's character. */
export function listLinkedArcBeats(projectId: string): Promise<LinkedArcBeat[]> {
  const hit = linkedCache.get(projectId);
  if (hit && Date.now() - hit.at < LINKED_TTL_MS) return hit.read;
  const read = (async () => {
    const { data, error } = await supabase.from('character_arcs').select('id, label, scene_id, position, script_characters(name)')
      .eq('project_id', projectId).not('scene_id', 'is', null);
    if (error) throw new Error(error.message || 'Could not load the arcs');
    return (data ?? []).flatMap((r) => {
      if (!r.scene_id) return [];
      const who = Array.isArray(r.script_characters) ? r.script_characters[0] : r.script_characters;
      return [{ id: r.id, label: r.label, scene_id: r.scene_id, position: r.position, character: who?.name ?? '' }];
    });
  })();
  linkedCache.set(projectId, { at: Date.now(), read });
  read.catch(() => { if (linkedCache.get(projectId)?.read === read) linkedCache.delete(projectId); });
  return read;
}

export async function listRelationships(projectId: string): Promise<NamedRelationship[]> {
  const { data, error } = await supabase.from('character_relationships').select('*').eq('project_id', projectId).order('created_at');
  if (error) throw new Error(error.message || 'Could not load the relationships');
  return data ?? [];
}

export async function saveRelationship(p: { projectId: string; characterId: string; otherId: string; userId: string; kind: string; /** What the other character is to this one; null clears it, left out keeps what is stored. */ kindBack?: string | null; note?: string }): Promise<NamedRelationship> {
  const kind = clean(p.kind, 60);
  if (!kind) throw new Error('Say what they are to each other');
  if (p.characterId === p.otherId) throw new Error('A character cannot be related to themselves');
  // One relationship per pair, whichever way it was written: update the existing row (either direction) instead of adding a mirror.
  const existing = await supabase.from('character_relationships').select('id')
    .eq('project_id', p.projectId)
    .or(`and(character_id.eq.${p.characterId},other_id.eq.${p.otherId}),and(character_id.eq.${p.otherId},other_id.eq.${p.characterId})`)
    .limit(1).maybeSingle();
  if (existing.error) throw new Error(existing.error.message || 'Could not save the relationship');
  const fields = { kind, note: clean(p.note ?? '', 500), ...(p.kindBack === undefined ? {} : { kind_back: clean(p.kindBack ?? '', 60) }) };
  // The kind reads from the first character to the other ("Ann is parent to Bob"): saving it from the other card turns the row round,
  // so "Bob is parent to Ann" is not stored as the opposite.
  const { data, error } = existing.data
    ? await supabase.from('character_relationships').update({ ...fields, character_id: p.characterId, other_id: p.otherId }).eq('id', existing.data.id).select('*').single()
    : await supabase.from('character_relationships').insert({ project_id: p.projectId, character_id: p.characterId, other_id: p.otherId, created_by: p.userId, ...fields }).select('*').single();
  if (error) throw new Error(error.message || 'Could not save the relationship');
  return data;
}

export async function deleteRelationship(id: string): Promise<void> {
  const { data, error } = await supabase.from('character_relationships').delete().eq('id', id).select('id');
  if (error) throw new Error(error.message || 'Could not remove the relationship');
  if (!data?.length) throw new Error('You cannot change the characters of this project');
}
