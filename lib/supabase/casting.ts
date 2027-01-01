import { supabase } from './client';
import { describeFailure } from '@/lib/studio/api';

/** A failed write in words a person can act on (a refused one names the permission where one permission decides it). */
function refused(error: { message: string; code?: string }, fallback: string): never {
  throw new Error(describeFailure(error, fallback));
}

/** Row-level security answers a refused update or delete with no rows and no error: that is not a save. */
function changed(res: { data: unknown[] | null; error: { message: string; code?: string } | null }, fallback: string, why: string) {
  if (res.error) refused(res.error, fallback);
  if (!res.data?.length) throw new Error(why);
}

const DECIDES = 'Nothing changed: it is gone, or you do not have “Decide casting” on this project.';

export interface Casting {
  id: string;
  project_id: string;
  character_id: string;
  character_name: string;
  crew_user_id: string;
  created_at: string | null;
  username?: string;
  avatar_url?: string;
}

export interface CastingWithProject extends Casting {
  project_title?: string;
}

export async function getCastingsForProject(projectId: string): Promise<Record<string, Casting>> {
  const { data, error } = await supabase
    .from('character_castings')
    .select('id, project_id, character_id, character_name, crew_user_id, created_at, profiles:crew_user_id(username, avatar_url)')
    .eq('project_id', projectId);
  if (error) throw error;
  const byId: Record<string, Casting> = {};
  for (const row of data ?? []) {
    const r = row as any;
    const name: string = row.character_name ?? 'Unknown';
    // Keyed by the character's name, upper-cased: every reader (the editor's cue card and Character Bible, the casting
    // board) looks a character up by the name it reads in the script.
    byId[name.toUpperCase()] = {
      ...row,
      character_name: name,
      character_id: row.character_id ?? '',
      username: r.profiles?.username ?? undefined,
      avatar_url: r.profiles?.avatar_url ?? undefined,
    };
  }
  return byId;
}

export async function getCastingsForUser(userId: string): Promise<CastingWithProject[]> {
  const { data, error } = await supabase
    .from('character_castings')
    .select('id, project_id, character_id, character_name, crew_user_id, created_at, projects:project_id(title)')
    .eq('crew_user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => {
    const r = row as any;
    return {
      ...row,
      character_id: row.character_id!,
      character_name: row.character_name ?? 'Unknown',
      project_title: r.projects?.title ?? undefined,
    };
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function setCasting(projectId: string, characterId: string, characterName: string, crewUserId: string, createdBy: string) {
  const { data, error } = await supabase
    .from('character_castings')
    .upsert(
      // A character not yet in the graph has no id (the editor passes its name): the castings_link_character trigger finds or
      // makes the row from the name. Sending the name as character_id fails the uuid column, and casting never saved.
      { project_id: projectId, ...(UUID.test(characterId) ? { character_id: characterId } : {}), character_name: characterName.toUpperCase(), crew_user_id: crewUserId, created_by: createdBy },
      { onConflict: 'project_id,character_name' },
    )
    .select()
    .single();
  if (error) refused(error, 'Could not cast');
  return { ...data, historyRecorded: await recorded(projectId, characterId, characterName, 'cast', createdBy) };
}

/** The casting itself is saved by now. The history has its own rule (Decide casting, and the actor is the writer), so its refusal is
 *  reported, not thrown: throwing would say the casting failed when it did not. */
async function recorded(projectId: string, characterId: string, characterName: string, action: string, actorId?: string): Promise<boolean> {
  try { await logCastingHistory(projectId, characterId, characterName, action, actorId); return true; }
  catch (e) { console.warn('Casting history was not recorded:', e); return false; }
}

export async function removeCasting(projectId: string, characterId: string, characterName: string, actorId?: string) {
  const { data, error } = await supabase
    .from('character_castings')
    .delete()
    .eq('project_id', projectId)
    .eq('character_name', characterName.toUpperCase())
    .select('id');
  if (error) refused(error, 'Could not reopen the role');
  if (!data?.length) {
    const left = await supabase.from('character_castings').select('id').eq('project_id', projectId).eq('character_name', characterName.toUpperCase());
    if (left.error) refused(left.error, 'Could not reopen the role');
    if (left.data?.length) throw new Error(DECIDES);
    return { historyRecorded: true }; // nobody was cast: nothing to record
  }
  return { historyRecorded: await recorded(projectId, characterId, characterName, 'released', actorId) };
}

export interface CastingHistoryEntry { id: string; character_name: string; character_id: string | null; action: string; created_at: string | null }

/**
 * Record a decision. The row keeps the name it was made under (a log is not rewritten);
 * `character_id` links it to the character when the caller has a real id, and the
 * casting_history_link_character trigger links it by name when it does not.
 */
export async function logCastingHistory(projectId: string, characterId: string, characterName: string, action: string, actorId?: string) {
  const { error } = await supabase
    .from('casting_history').insert({
      project_id: projectId, character_name: characterName.toUpperCase(), action, actor_id: actorId ?? null,
      ...(UUID.test(characterId) ? { character_id: characterId } : {}),
    });
  if (error) throw error;
}

export async function listCastingHistory(projectId: string): Promise<CastingHistoryEntry[]> {
  const { data, error } = await supabase
    .from('casting_history').select('id, character_name, character_id, action, created_at')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data ?? [];
}

/**
 * The name to show for a decision: the linked character's current name (a rename since is
 * followed), the name the row was written under when it is unlinked or the character is gone.
 * `was` is the old name when the two differ, so the board can say so.
 */
export function historyName(entry: Pick<CastingHistoryEntry, 'character_name' | 'character_id'>, nameOf: (id: string) => string | undefined): { name: string; was: string | null } {
  const now = entry.character_id ? nameOf(entry.character_id) : undefined;
  if (!now) return { name: entry.character_name, was: null };
  return { name: now, was: now.toUpperCase() === entry.character_name.toUpperCase() ? null : entry.character_name };
}

export interface CastingNote { id: string; note: string; created_at: string | null; character_id: string | null }

/**
 * A character's notes: the ones linked to the character by id, plus the ones that carry the
 * name but no link (a name no character could take, or a character since removed — the note
 * was about that role, so it still reads under it). The name stays the label; the id is the key.
 */
export async function listCastingNotes(projectId: string, characterName: string, characterId?: string | null): Promise<CastingNote[]> {
  const name = characterName.toUpperCase();
  if (characterId && UUID.test(characterId)) {
    const linked = await supabase.from('casting_notes').select('id, note, created_at, character_id')
      .eq('project_id', projectId).eq('character_id', characterId);
    if (linked.error) throw linked.error;
    const unlinked = await supabase.from('casting_notes').select('id, note, created_at, character_id')
      .eq('project_id', projectId).eq('character_name', name).is('character_id', null);
    if (unlinked.error) throw unlinked.error;
    return [...(linked.data ?? []), ...(unlinked.data ?? [])]
      .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
  }
  const { data, error } = await supabase
    .from('casting_notes').select('id, note, created_at, character_id')
    .eq('project_id', projectId).eq('character_name', name)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function listAllCastingNotes(projectId: string): Promise<(CastingNote & { character_name: string })[]> {
  const { data, error } = await supabase
    .from('casting_notes').select('id, note, created_at, character_name, character_id')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addCastingNote(projectId: string, characterName: string, note: string, userId: string, characterId?: string | null) {
  const { error } = await supabase
    .from('casting_notes').insert({
      project_id: projectId, character_name: characterName.toUpperCase(), note, created_by: userId,
      // A character not yet in the graph has no id: the casting_notes_link_character trigger finds or
      // makes the row from the name. Sending the name as character_id fails the uuid column.
      ...(characterId && UUID.test(characterId) ? { character_id: characterId } : {}),
    });
  if (error) refused(error, 'Could not add the note');
}

export async function deleteCastingNote(id: string) {
  changed(await supabase.from('casting_notes').delete().eq('id', id).select('id'), 'Could not remove the note', DECIDES);
}

export interface CastingAudition { id: string; crew_user_id: string; scheduled_at: string; notes: string | null; character_id: string | null }

/** A role's auditions, keyed the way listCastingNotes is: linked by character id, unlinked by name. Soonest first. */
export async function listAuditions(projectId: string, characterName: string, characterId?: string | null): Promise<CastingAudition[]> {
  const name = characterName.toUpperCase();
  const cols = 'id, crew_user_id, scheduled_at, notes, character_id';
  if (characterId && UUID.test(characterId)) {
    const linked = await supabase.from('casting_auditions').select(cols)
      .eq('project_id', projectId).eq('character_id', characterId);
    if (linked.error) throw linked.error;
    const unlinked = await supabase.from('casting_auditions').select(cols)
      .eq('project_id', projectId).eq('character_name', name).is('character_id', null);
    if (unlinked.error) throw unlinked.error;
    return [...(linked.data ?? []), ...(unlinked.data ?? [])]
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  }
  const { data, error } = await supabase
    .from('casting_auditions').select(cols)
    .eq('project_id', projectId).eq('character_name', name)
    .order('scheduled_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function scheduleAudition(projectId: string, characterName: string, crewUserId: string, scheduledAt: string, userId: string, notes?: string, characterId?: string | null) {
  const { error } = await supabase
    .from('casting_auditions').insert({
      project_id: projectId, character_name: characterName.toUpperCase(), crew_user_id: crewUserId, scheduled_at: scheduledAt, notes: notes || null, created_by: userId,
      // As with notes: no id yet, no problem — the casting_auditions_link_character trigger links by name.
      ...(characterId && UUID.test(characterId) ? { character_id: characterId } : {}),
    });
  if (error) refused(error, 'Could not schedule the audition');
}

export async function cancelAudition(id: string) {
  changed(await supabase.from('casting_auditions').delete().eq('id', id).select('id'), 'Could not cancel the audition', DECIDES);
}

export type CandidateStatus = 'shortlisted' | 'callback' | 'passed';
export const CANDIDATE_STATUSES: CandidateStatus[] = ['shortlisted', 'callback', 'passed'];
export interface CastingCandidate { id: string; name: string; status: CandidateStatus; reel_url: string | null; note: string | null; user_id: string | null; character_id: string | null }

/** A reel link must be http(s); the table refuses anything else, so say so before the round trip. */
export function cleanReelUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v) && !/^https?:\/\//i.test(v)) throw new Error('A reel link must start with http:// or https://');
  const url = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try { return new URL(url).href; } catch { throw new Error('That reel link is not a valid web address'); }
}

/** A role's shortlist, keyed the way listCastingNotes is: linked by character id, unlinked by name. */
export async function listCandidates(projectId: string, characterName: string, characterId?: string | null): Promise<CastingCandidate[]> {
  const name = characterName.toUpperCase();
  if (characterId && UUID.test(characterId)) {
    const linked = await supabase.from('casting_candidates').select('id, name, status, reel_url, note, user_id, character_id, created_at')
      .eq('project_id', projectId).eq('character_id', characterId);
    if (linked.error) throw linked.error;
    const unlinked = await supabase.from('casting_candidates').select('id, name, status, reel_url, note, user_id, character_id, created_at')
      .eq('project_id', projectId).eq('character_name', name).is('character_id', null);
    if (unlinked.error) throw unlinked.error;
    return [...(linked.data ?? []), ...(unlinked.data ?? [])]
      .sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? '')) as CastingCandidate[];
  }
  const { data, error } = await supabase
    .from('casting_candidates').select('id, name, status, reel_url, note, user_id, character_id, created_at')
    .eq('project_id', projectId).eq('character_name', name)
    .order('created_at');
  if (error) throw error;
  return (data ?? []) as CastingCandidate[];
}

export async function addCandidate(projectId: string, characterName: string, input: { name: string; reel_url?: string; note?: string; user_id?: string | null; character_id?: string | null }, userId?: string) {
  const name = input.name.trim();
  if (!name) throw new Error('Give the candidate a name');
  const { error } = await supabase.from('casting_candidates').insert({
    project_id: projectId, character_name: characterName.toUpperCase(), name,
    reel_url: cleanReelUrl(input.reel_url ?? ''), note: input.note?.trim() || null, user_id: input.user_id ?? null, created_by: userId ?? null,
    // As with notes: no id yet, no problem — the casting_candidates_link_character trigger links by name.
    ...(input.character_id && UUID.test(input.character_id) ? { character_id: input.character_id } : {}),
  });
  if (error) refused(error, 'Could not add the candidate');
}

export async function updateCandidate(id: string, patch: Partial<Pick<CastingCandidate, 'status' | 'note'>>) {
  changed(await supabase.from('casting_candidates').update(patch).eq('id', id).select('id'), 'Could not save the candidate', DECIDES);
}

/** Puts a removed candidate back as it was (same id), for Undo. */
export async function restoreCandidate(projectId: string, characterName: string, c: CastingCandidate & { character_id?: string | null }, userId?: string) {
  const { error } = await supabase.from('casting_candidates').insert({
    id: c.id, project_id: projectId, character_name: characterName.toUpperCase(), name: c.name, status: c.status, reel_url: c.reel_url ?? null,
    note: c.note ?? null, user_id: c.user_id ?? null, created_by: userId ?? null,
    ...(c.character_id && UUID.test(c.character_id) ? { character_id: c.character_id } : {}),
  });
  if (error) refused(error, 'Could not bring the candidate back');
}

export async function deleteCandidate(id: string) {
  changed(await supabase.from('casting_candidates').delete().eq('id', id).select('id'), 'Could not remove the candidate', DECIDES);
}

export async function listAllCandidates(projectId: string): Promise<Array<CastingCandidate & { character_name: string }>> {
  const { data, error } = await supabase
    .from('casting_candidates').select('id, name, status, reel_url, note, user_id, character_name, character_id')
    .eq('project_id', projectId).order('created_at');
  if (error) throw error;
  return (data ?? []) as Array<CastingCandidate & { character_name: string }>;
}


export interface CandidatePhoto { candidate_id: string; media_id: string; title: string | null; url: string | null }

// One shortlist is mounted per character, and each used to read the whole project's photos, tapes and library lists. Calls for the
// same project within a moment share one read; any attach or detach drops the lot AFTER it lands, so a read that
// started while the change was in flight cannot be served as the fresh one. Failures are not kept.
const SHARE_MS = 1500;
const shared = new Map<string, { at: number; p: Promise<unknown> }>();
function sharedRead<T>(key: string, read: () => Promise<T>): Promise<T> {
  const hit = shared.get(key);
  if (hit && Date.now() - hit.at < SHARE_MS) return hit.p as Promise<T>;
  const p = read();
  shared.set(key, { at: Date.now(), p });
  p.catch(() => { if (shared.get(key)?.p === p) shared.delete(key); });
  return p;
}
/** Test hook and mutation hook: forget every shared read. */
export function forgetSharedReads() { shared.clear(); }

const PHOTO_BUCKET = 'project-media';

/** The photos on a project's candidates, keyed by candidate id, each with a short-lived link to the image (or its external address). */
export function listCandidatePhotos(projectId: string): Promise<Record<string, CandidatePhoto[]>> {
  return sharedRead(`photos:${projectId}`, () => listCandidatePhotosRead(projectId));
}

async function listCandidatePhotosRead(projectId: string): Promise<Record<string, CandidatePhoto[]>> {
  const { data, error } = await supabase
    .from('casting_candidate_photos')
    .select('candidate_id, media_id, position, created_at, media:media!casting_candidate_photos_media_fkey(title, storage_path, external_url)')
    .eq('project_id', projectId)
    .order('position').order('created_at');
  if (error) throw error;
  const rows = (data ?? []) as unknown as Array<{ candidate_id: string; media_id: string; media: { title: string | null; storage_path: string | null; external_url: string | null } | null }>;
  const paths = Array.from(new Set(rows.map((r) => r.media?.storage_path).filter((p): p is string => !!p)));
  const signed: Record<string, string> = {};
  if (paths.length) {
    const res = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 3600);
    if (res.error) throw res.error;
    for (const r of res.data ?? []) if (r.path && r.signedUrl && !r.error) signed[r.path] = r.signedUrl;
  }
  const out: Record<string, CandidatePhoto[]> = {};
  for (const r of rows) {
    const url = r.media?.storage_path ? signed[r.media.storage_path] ?? null : r.media?.external_url ?? null;
    (out[r.candidate_id] ??= []).push({ candidate_id: r.candidate_id, media_id: r.media_id, title: r.media?.title ?? null, url });
  }
  return out;
}

/** The project's library images, newest first: what a producer can attach to a candidate. */
export function listLibraryImages(projectId: string): Promise<Array<{ id: string; title: string | null }>> {
  return sharedRead(`images:${projectId}`, () => listLibraryImagesRead(projectId));
}

async function listLibraryImagesRead(projectId: string): Promise<Array<{ id: string; title: string | null }>> {
  const { data, error } = await supabase.from('media').select('id, title')
    .eq('project_id', projectId).eq('kind', 'image').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function attachCandidatePhoto(projectId: string, candidateId: string, mediaId: string) {
  if (!UUID.test(candidateId) || !UUID.test(mediaId)) throw new Error('Pick a candidate and an image');
  try {
    const { error } = await supabase.from('casting_candidate_photos').insert({ project_id: projectId, candidate_id: candidateId, media_id: mediaId });
    if (error) {
      if (error.code === '23505') throw new Error('That photo is already on this candidate');
      refused(error, 'Could not attach the photo');
    }
  } finally { forgetSharedReads(); }
}

// ── Audition days: a kind of call sheet (casting_audition_days / casting_audition_slots) ────────────────────────────────

export interface AuditionDaySlot { id: string; candidate_id: string; slot_time: string; notes: string | null; sides: string | null; candidate: string; character: string; user_id: string | null }
export interface AuditionDay {
  id: string; day_date: string; general_call: string; slot_minutes: number; location_address: string | null; notes: string | null;
  issued_at: string | null; slots: AuditionDaySlot[];
}

export async function listAuditionDays(projectId: string): Promise<AuditionDay[]> {
  const days = await supabase.from('casting_audition_days')
    .select('id, day_date, general_call, slot_minutes, location_address, notes, issued_at')
    .eq('project_id', projectId).order('day_date');
  if (days.error) throw days.error;
  const slots = await supabase.from('casting_audition_slots')
    .select('id, day_id, candidate_id, slot_time, notes, sides, candidate:casting_candidates!casting_audition_slots_candidate_fkey(name, character_name, user_id)')
    .eq('project_id', projectId).order('slot_time');
  if (slots.error) throw slots.error;
  const rows = (slots.data ?? []) as unknown as Array<{ id: string; day_id: string; candidate_id: string; slot_time: string; notes: string | null; sides: string | null; candidate: { name: string; character_name: string; user_id: string | null } | null }>;
  return (days.data ?? []).map((d) => ({
    ...d,
    slots: rows.filter((s) => s.day_id === d.id).map((s) => ({
      id: s.id, candidate_id: s.candidate_id, slot_time: s.slot_time, notes: s.notes, sides: s.sides,
      candidate: s.candidate?.name ?? 'Candidate', character: s.candidate?.character_name ?? '', user_id: s.candidate?.user_id ?? null,
    })),
  }));
}

export async function createAuditionDay(projectId: string, input: { day_date: string; general_call?: string; slot_minutes?: number; location_address?: string; notes?: string }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.day_date)) throw new Error('Pick a date for the audition day');
  const { data, error } = await supabase.from('casting_audition_days').insert({
    project_id: projectId, day_date: input.day_date,
    ...(input.general_call ? { general_call: input.general_call } : {}),
    ...(input.slot_minutes ? { slot_minutes: input.slot_minutes } : {}),
    location_address: input.location_address?.trim() || null, notes: input.notes?.trim() || null,
  }).select('id').single();
  if (error) {
    if (error.code === '23505') throw new Error('There is already an audition day on that date');
    refused(error, 'Could not add the audition day');
  }
  return data.id;
}

export async function updateAuditionDay(id: string, patch: { general_call?: string; slot_minutes?: number; location_address?: string | null; notes?: string | null }) {
  changed(await supabase.from('casting_audition_days').update(patch).eq('id', id).select('id'), 'Could not save the audition day', DECIDES);
}

export async function deleteAuditionDay(id: string) {
  changed(await supabase.from('casting_audition_days').delete().eq('id', id).select('id'), 'Could not delete the audition day', DECIDES);
}

export async function addAuditionSlot(projectId: string, dayId: string, candidateId: string, slotTime: string, notes?: string) {
  if (!UUID.test(dayId) || !UUID.test(candidateId)) throw new Error('Pick a day and a candidate');
  const { error } = await supabase.from('casting_audition_slots').insert({ project_id: projectId, day_id: dayId, candidate_id: candidateId, slot_time: slotTime, notes: notes?.trim() || null });
  if (error) {
    if (error.code === '23505') throw new Error('That candidate is already on this day');
    refused(error, 'Could not add the time');
  }
}

export async function updateAuditionSlot(id: string, patch: { slot_time?: string; notes?: string | null; sides?: string | null }) {
  if (patch.sides !== undefined) {
    patch = { ...patch, sides: patch.sides?.trim() || null };
    if ((patch.sides ?? '').length > 200) throw new Error('Sides are up to 200 characters: the scenes or pages to read');
  }
  changed(await supabase.from('casting_audition_slots').update(patch).eq('id', id).select('id'), 'Could not save the time', DECIDES);
}

export async function removeAuditionSlot(id: string) {
  changed(await supabase.from('casting_audition_slots').delete().eq('id', id).select('id'), 'Could not remove the time', DECIDES);
}

/** Mark the day issued. Returns the moment, so the caller can tell the candidates who are on the platform. */
export async function issueAuditionDay(id: string, userId: string): Promise<string> {
  const at = new Date().toISOString();
  changed(await supabase.from('casting_audition_days').update({ issued_at: at, issued_by: userId }).eq('id', id).select('id'), 'Could not issue the day', DECIDES);
  return at;
}

export async function detachCandidatePhoto(candidateId: string, mediaId: string) {
  try {
    changed(await supabase.from('casting_candidate_photos').delete().eq('candidate_id', candidateId).eq('media_id', mediaId).select('media_id'), 'Could not remove the photo', DECIDES);
  } finally { forgetSharedReads(); }
}

// ── Self-tapes: a video or link from the Library attached to a candidate (casting_candidate_tapes) ──────────────────────

export interface CandidateTape { candidate_id: string; media_id: string; title: string | null; kind: 'video' | 'link'; url: string | null }

/** The tapes on a project's candidates, keyed by candidate id, each with a short-lived link to the video (or its external address). */
export function listCandidateTapes(projectId: string): Promise<Record<string, CandidateTape[]>> {
  return sharedRead(`tapes:${projectId}`, () => listCandidateTapesRead(projectId));
}

async function listCandidateTapesRead(projectId: string): Promise<Record<string, CandidateTape[]>> {
  const { data, error } = await supabase
    .from('casting_candidate_tapes')
    .select('candidate_id, media_id, created_at, media:media!casting_candidate_tapes_media_fkey(title, kind, storage_path, external_url)')
    .eq('project_id', projectId)
    .order('created_at');
  if (error) throw error;
  const rows = (data ?? []) as unknown as Array<{ candidate_id: string; media_id: string; media: { title: string | null; kind: string; storage_path: string | null; external_url: string | null } | null }>;
  const paths = Array.from(new Set(rows.map((r) => r.media?.storage_path).filter((p): p is string => !!p)));
  const signed: Record<string, string> = {};
  if (paths.length) {
    const res = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 3600);
    if (res.error) throw res.error;
    for (const r of res.data ?? []) if (r.path && r.signedUrl && !r.error) signed[r.path] = r.signedUrl;
  }
  const out: Record<string, CandidateTape[]> = {};
  for (const r of rows) {
    const url = r.media?.storage_path ? signed[r.media.storage_path] ?? null : r.media?.external_url ?? null;
    (out[r.candidate_id] ??= []).push({ candidate_id: r.candidate_id, media_id: r.media_id, title: r.media?.title ?? null, kind: r.media?.kind === 'link' ? 'link' : 'video', url });
  }
  return out;
}

/** The project's library videos and links, newest first: what a producer can attach to a candidate as a tape. */
export function listLibraryTapes(projectId: string): Promise<Array<{ id: string; title: string | null }>> {
  return sharedRead(`libtapes:${projectId}`, () => listLibraryTapesRead(projectId));
}

async function listLibraryTapesRead(projectId: string): Promise<Array<{ id: string; title: string | null }>> {
  const { data, error } = await supabase.from('media').select('id, title')
    .eq('project_id', projectId).in('kind', ['video', 'link']).order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function attachCandidateTape(projectId: string, candidateId: string, mediaId: string) {
  if (!UUID.test(candidateId) || !UUID.test(mediaId)) throw new Error('Pick a candidate and a video');
  try {
    const { error } = await supabase.from('casting_candidate_tapes').insert({ project_id: projectId, candidate_id: candidateId, media_id: mediaId });
    if (error) {
      if (error.code === '23505') throw new Error('That tape is already on this candidate');
      refused(error, 'Could not attach the tape');
    }
  } finally { forgetSharedReads(); }
}

export async function detachCandidateTape(candidateId: string, mediaId: string) {
  try {
    changed(await supabase.from('casting_candidate_tapes').delete().eq('candidate_id', candidateId).eq('media_id', mediaId).select('media_id'), 'Could not remove the tape', DECIDES);
  } finally { forgetSharedReads(); }
}


// ── Self-tape requests: a link per role; a performer signs in and sends a tape link (casting_tape_requests / _submissions) ─────

export interface TapeRequest { id: string; character_name: string; token: string; expires_at: string; revoked_at: string | null }
export interface TapeSubmission { id: string; request_id: string; character_name: string; name: string; url: string; note: string | null; status: 'new' | 'accepted' | 'dismissed'; user_id: string; created_at: string }

/** The address a performer opens (the suite's own page; it asks them to sign in first). */
export function tapeRequestUrl(token: string, origin: string): string { return `${origin.replace(/\/$/, '')}/cast/${token}`; }

/** A role's request links, newest first (only people who decide casting can read them). Keyed by the character when its id is known,
 *  so a renamed role keeps its links; a link made before the character existed is found by its name. */
export async function listTapeRequests(projectId: string, characterName: string, characterId?: string | null): Promise<TapeRequest[]> {
  const cols = 'id, character_name, token, expires_at, revoked_at, created_at';
  const name = characterName.trim().toUpperCase();
  const base = () => supabase.from('casting_tape_requests').select(cols).eq('project_id', projectId);
  if (characterId && UUID.test(characterId)) {
    const [linked, unlinked] = await Promise.all([base().eq('character_id', characterId), base().eq('character_name', name).is('character_id', null)]);
    if (linked.error) throw linked.error;
    if (unlinked.error) throw unlinked.error;
    return newestFirst([...(linked.data ?? []), ...(unlinked.data ?? [])]) as unknown as TapeRequest[];
  }
  const { data, error } = await base().eq('character_name', name).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as TapeRequest[];
}

function newestFirst<T extends { created_at?: string | null }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
}

/** Makes a link for a role that is open for 30 days. */
export async function createTapeRequest(projectId: string, characterName: string): Promise<TapeRequest> {
  const { data, error } = await supabase.from('casting_tape_requests')
    .insert({ project_id: projectId, character_name: characterName.trim().toUpperCase() })
    .select('id, character_name, token, expires_at, revoked_at').single();
  if (error) refused(error, 'Could not make the link');
  return data as TapeRequest;
}

/** Closes a link at once: a performer who opens it afterwards is told it is not open any more. */
export async function revokeTapeRequest(id: string) {
  changed(await supabase.from('casting_tape_requests').update({ revoked_at: new Date().toISOString() }).eq('id', id).select('id'), 'Could not close the link', DECIDES);
}

/** Tapes sent to a role's links that are not dismissed, newest first (by the character when its id is known, else by name). */
export async function listTapeSubmissions(projectId: string, characterName: string, characterId?: string | null): Promise<TapeSubmission[]> {
  const cols = 'id, request_id, character_name, name, url, note, status, user_id, created_at';
  const name = characterName.trim().toUpperCase();
  const base = () => supabase.from('casting_tape_submissions').select(cols).eq('project_id', projectId).neq('status', 'dismissed');
  if (characterId && UUID.test(characterId)) {
    const [linked, unlinked] = await Promise.all([base().eq('character_id', characterId), base().eq('character_name', name).is('character_id', null)]);
    if (linked.error) throw linked.error;
    if (unlinked.error) throw unlinked.error;
    return newestFirst([...(linked.data ?? []), ...(unlinked.data ?? [])]) as unknown as TapeSubmission[];
  }
  const { data, error } = await base().eq('character_name', name).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as TapeSubmission[];
}

/** How many tapes performers sent that the team has not looked at yet, per role (current character name, upper case, when the character is linked and readable; the stored name otherwise). Casting readers only. */
export async function countNewTapes(projectId: string): Promise<Record<string, number>> {
  const { data, error } = await supabase.from('casting_tape_submissions').select('character_id, character_name').eq('project_id', projectId).eq('status', 'new');
  if (error) throw error;
  const rows = (data ?? []) as Array<{ character_id: string | null; character_name: string }>;
  const ids = Array.from(new Set(rows.map((r) => r.character_id).filter((id): id is string => !!id)));
  const current = new Map<string, string>();
  if (ids.length) {
    const { data: chars } = await supabase.from('characters').select('id, name').in('id', ids);
    for (const c of (chars ?? []) as Array<{ id: string; name: string }>) current.set(c.id, c.name);
  }
  const out: Record<string, number> = {};
  for (const r of rows) {
    const name = ((r.character_id && current.get(r.character_id)) || r.character_name).toUpperCase();
    out[name] = (out[name] ?? 0) + 1;
  }
  return out;
}

export interface MyTape {
  id: string; character_name: string; name: string; url: string; note: string | null; status: TapeSubmission['status']; created_at: string;
  /** The project's title while the tape's link is open (the link itself shows it); null once the link is closed or expired. */
  project_title?: string | null;
}

/** The tapes the signed-in person sent through request links, newest first, with the character's current name (definer
 *  RPC: only the caller's own rows; the project's title only while the link is open, `20270101220000`). */
export async function listMyTapes(): Promise<MyTape[]> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user?.id) return [];
  const { data, error } = await supabase.rpc('my_casting_tapes');
  if (error) throw error;
  return (data ?? []) as unknown as MyTape[];
}

/** A performer withdraws a tape they sent (the table's own-row delete). */
export async function withdrawMyTape(id: string) {
  changed(await supabase.from('casting_tape_submissions').delete().eq('id', id).select('id'), 'Could not withdraw the tape', 'Nothing changed: that tape is already gone.');
}

export async function dismissTapeSubmission(id: string) {
  changed(await supabase.from('casting_tape_submissions').update({ status: 'dismissed' }).eq('id', id).select('id'), 'Could not dismiss the tape', DECIDES);
}

/** Adds the performer to the role's shortlist with their tape as the reel link, and marks the tape accepted, in one step. */
export async function acceptTapeSubmission(id: string): Promise<string> {
  const { data, error } = await supabase.rpc('accept_casting_tape', { p_submission: id });
  if (error) refused(error, 'Could not add the performer to the shortlist');
  return data as string;
}

export interface TapeRequestView { character_name: string; project_title: string; expires_at: string; mine: { name: string; url: string; note: string | null; status: TapeSubmission['status'] } | null }

/** What a performer sees at a link: null when it is unknown, closed or expired. */
export async function getTapeRequest(token: string): Promise<TapeRequestView | null> {
  const { data, error } = await supabase.rpc('get_casting_tape_request', { p_token: token });
  if (error) throw error;
  return (data ?? null) as TapeRequestView | null;
}

/** A performer sends (or replaces, until the team looks at it) their tape. The database's sentences are shown as they are. */
export async function submitTape(token: string, input: { name: string; url: string; note?: string }) {
  let url: string | null;
  try { url = cleanReelUrl(input.url); } catch { throw new Error('The tape must be a web link starting with http:// or https://'); }
  if (!url) throw new Error('Paste the link to your tape');
  const { error } = await supabase.rpc('submit_casting_tape', { p_token: token, p_name: input.name, p_url: url, p_note: input.note ?? '' });
  if (error) throw new Error(['P0001', '22023', '28000'].includes(error.code ?? '') ? error.message : describeFailure(error, 'Could not send your tape'));
}

/** The signed-in person's username, to pre-fill the name on a self-tape. Empty when there is none. */
export async function getMyUsername(userId: string): Promise<string> {
  const { data, error } = await supabase.from('profiles').select('username').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data?.username ?? '';
}

/** Issued audition days, for the schedule: date, call, place and how many are booked. No candidate names; draft days stay on the board. */
export async function listIssuedAuditionDayNotes(projectId: string): Promise<import('@/lib/casting/audition-day').AuditionDayNote[]> {
  const days = await supabase.from('casting_audition_days').select('id, day_date, general_call, location_address')
    .eq('project_id', projectId).not('issued_at', 'is', null).order('day_date');
  if (days.error) throw days.error;
  if (!days.data?.length) return [];
  const slots = await supabase.from('casting_audition_slots').select('day_id').eq('project_id', projectId);
  if (slots.error) throw slots.error;
  const n = new Map<string, number>();
  for (const r of (slots.data ?? []) as Array<{ day_id: string }>) n.set(r.day_id, (n.get(r.day_id) ?? 0) + 1);
  return days.data.map((d) => ({ ...d, count: n.get(d.id) ?? 0 }));
}
