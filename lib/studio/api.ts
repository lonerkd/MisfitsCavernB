// The Studio data layer. Every read and write of the media library, the scene
// index and the links between them goes through here.
//
// It takes the Supabase client as a parameter: the app passes its browser
// client (lib/studio/index.ts), and tests/integration pass a signed-in persona,
// so the integration suite exercises this exact code against a real database.

import { UndoRefused } from '@/lib/os/undo';
import { beginUpload } from '@/lib/island/uploads';
import { uploadWithProgress } from '@/lib/supabase/uploadProgress';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Tables } from '@/lib/supabase/database.types';
import { logActivity } from '@/lib/supabase/activity';
import { callFor, toSnapshot } from './call-sheet';
import { placeResolver, placeWithSet } from '@/lib/film/places';
import { planSceneSync, type ParsedSceneInput } from './scene-sync';
import type { TranscriptLineDraft } from './transcript';
import type { SharedBoard } from './boards';
import { SIZES, clampPoint, isBoardAccess, isTemplate, nextSpot, templateSeed, type BoardAccess, type BoardTemplate } from './boards';
import { forgetReadingContext } from './reading-cache';
import type { SuiteRows } from '@/lib/scriptos/suite-priors';
import { refusalText } from '@/lib/os/finish';
import { linkRow, noteRow } from './library-rows';
import { kindFromMime, safeFileName, titleFromFileName, uploadProblem } from './media-kind';

export type Client = SupabaseClient<Database>;
export type Media = Tables<'media'>;
export type SceneRow = Tables<'scenes'>;
export type SceneMedia = Tables<'scene_media'>;
export type CharacterMedia = Tables<'character_media'>;
export type Shot = Tables<'shots'>;
export type MoodBoard = Tables<'mood_boards'>;
export type MoodBoardItem = Tables<'mood_board_items'>;
export type MoodBoardShare = Tables<'mood_board_shares'>;
export type MoodBoardPin = Tables<'mood_board_pins'>;
export type CallSheet = Tables<'call_sheets'>;
export type CallSheetCall = Tables<'call_sheet_calls'>;
export type CallSheetAck = Tables<'call_sheet_acks'>;
export interface CallSheetScene { id: string; scene_number: number; scene_label?: string | null; ordinal: number | null; script_id: string | null; heading: string | null; title: string; location: string | null; est_duration: string | null; /** Who is in it: the linked characters (upper case, by name), else the older cast text. */ cast: string[] }
export interface CallSheetPerson { id: string; username: string; craft: string | null }
/** One issued call sheet as one person sees it: where, when, and the call they have on it. */
export interface MyCall {
  sheet: CallSheet;
  project: { id: string; title: string };
  /** Their own call, else the call of a role they play; null when the sheet gives them none (they are on the general call). */
  mine: { call_time: string | null; remarks: string | null; as?: string } | null;
  /** The version they confirmed, or null. */
  acked: number | null;
}
export interface CallSheetView {
  sheet: CallSheet;
  calls: CallSheetCall[];
  project: { id: string; title: string; creator_id: string; logo_url?: string | null } | null;
  scenes: CallSheetScene[];
  people: Map<string, CallSheetPerson>;
  castAs: string[];
  castIds: string[];
  acked: number | null;
}
export type ProjectLocation = Tables<'project_locations'>;
export type StoryCharacter = Pick<Tables<'characters'>, 'id' | 'name'>;
export type SceneState = Tables<'scene_states'>;
export type SceneCharacter = Pick<Tables<'scene_characters'>, 'scene_id' | 'character_id' | 'project_id'>;
export type ReadingCorrection = Tables<'reading_corrections'>;
export type Vendor = Tables<'vendors'>;
export type Expense = Tables<'expenses'>;
export type Timesheet = Tables<'timesheets'>;
export type BudgetItem = Tables<'budget_items'>;
export type ExpenseInput = Pick<Expense, 'description' | 'amount'> & Partial<Pick<Expense, 'budget_item_id' | 'vendor_id' | 'status' | 'po_number' | 'spent_on' | 'receipt_media_id'>>;
export type ProjectDocument = Tables<'project_documents'>;
export type TranscriptLine = Tables<'transcript_lines'>;
export type TranscriptPatch = Partial<Pick<TranscriptLine, 'start_ms' | 'end_ms' | 'speaker' | 'text'>>;
export type DocumentFields = Partial<Pick<ProjectDocument, 'kind' | 'title' | 'status' | 'person_id' | 'vendor_id' | 'location_id' | 'party' | 'expires_on' | 'notes'>>;
export type LocationPatch = Partial<Pick<ProjectLocation, 'address' | 'contact' | 'status' | 'permit' | 'cost' | 'notes' | 'latitude' | 'longitude' | 'timezone'>>;
/** One row per project and day number: the day the schedule, the call sheet and the set log share. */
export type ShootDay = Tables<'shoot_days'>;
export type CallSheetPatch = Partial<Pick<CallSheet, 'shoot_date' | 'general_call' | 'shooting_call' | 'estimated_wrap' | 'location_address' | 'weather' | 'notes' | 'hospital_name' | 'hospital_address' | 'hospital_phone' | 'police_phone' | 'medic' | 'pickup'>>;
export type PostCut = Tables<'post_cuts'>;
export type PostNote = Tables<'post_notes'>;
export type PostItem = Tables<'post_items'>;
export type SetLogRow = Tables<'set_log'>;
export type SetLogEntry = Pick<SetLogRow, 'project_id' | 'kind'> & Partial<Pick<SetLogRow, 'at' | 'call_sheet_id' | 'scene_id' | 'shot_id' | 'take' | 'body' | 'media_id'>>;
export const POST_DEPARTMENTS = ['edit', 'sound', 'music', 'color', 'vfx', 'titles', 'general'] as const;
export type PostDepartment = (typeof POST_DEPARTMENTS)[number];
export const POST_DEPT_LABEL: Record<PostDepartment, string> = { edit: 'Edit', sound: 'Sound', music: 'Music', color: 'Colour', vfx: 'VFX', titles: 'Titles', general: 'General' };
export const POST_DEPT_COLOR: Record<PostDepartment, string> = { edit: '#a5b4fc', sound: '#34d399', music: '#f472b6', color: '#fbbf24', vfx: '#60a5fa', titles: '#e5e7eb', general: '#9ca3af' };
export const POST_STATUSES = ['todo', 'in_progress', 'review', 'done'] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

/**
 * Who a call is for: a crew member, or a character (the actor playing them).
 * A character target carries its id and its name: matching and reading key on
 * the id, while the write still sends the name as the label — the
 * `calls_link_character` trigger derives the row's `character_id` from that
 * name, so the two agree by construction.
 */
export type CallTarget = { crew_user_id: string } | { character_id: string; character_name: string };

/**
 * The saved call for one target, if any. Crew match by user id; cast match by
 * character id alone — never by name, so two characters who share a name (or
 * one renamed since its call was saved) can never claim each other's call.
 */
export function findCall<T extends Pick<CallSheetCall, 'crew_user_id' | 'character_id'>>(calls: readonly T[], target: CallTarget): T | undefined {
  return 'crew_user_id' in target
    ? calls.find((c) => c.crew_user_id === target.crew_user_id)
    : calls.find((c) => c.character_id != null && c.character_id === target.character_id);
}
export type ShotPatch = Partial<Pick<Shot, 'shot_size' | 'angle' | 'movement' | 'lens' | 'description' | 'status' | 'frame_media_id' | 'order_index' | 'frame_arrows' | 'frame_tags'>>;

/** A "Shot" margin note in the script that created a shot (script_annotations routed to shots). */
export type LineCutNote = PostNote & { cut_title: string };
export type ShotNote = { id: string; script_id: string; line_index: number; text: string; routed_id: string };

/** Next shot number in a scene: one past the highest numeric one. */
export function nextShotNumber(shots: Pick<Shot, 'shot_number'>[]): string {
  const max = shots.reduce((m, x) => Math.max(m, parseInt(x.shot_number, 10) || 0), 0);
  return String(max + 1);
}

export const MEDIA_BUCKET = 'project-media';
/** Paperwork files: private to those who shape the project (and the person a document is about). */
export const PAPERS_BUCKET = 'project-papers';

export interface MediaMeta {
  width?: number | null;
  height?: number | null;
  duration_seconds?: number | null;
}

export interface LookbookMedia {
  id: string;
  kind: Media['kind'];
  title: string;
  board: string | null;
  storage_path: string | null;
  external_url: string | null;
  mime_type: string | null;
  width: number | null;
  height: number | null;
}

export interface Lookbook {
  media: LookbookMedia[];
  scenes: Array<{ id: string; scene_number: number; scene_label?: string | null; heading: string; media_ids: string[] }>;
}

/** A failed call, with a message fit to show a person. */
export class StudioError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = 'StudioError';
  }
}

// Postgres/PostgREST codes → words a person can act on. Our own raised
// exceptions (P0001, 42501 with a message from a trigger) are already phrased
// for people and pass through; constraint names never reach the screen.
const FRIENDLY: Record<string, string> = {
  '23505': 'That already exists.',
  '23503': 'Something this depends on was deleted — refresh and try again.',
  '23514': 'That value isn’t allowed here.',
  '22001': 'That’s too long.',
  'PGRST116': 'That item no longer exists, or you can’t see it.',
};

/** Codes for a table or column the database does not have yet: code that shipped before its migration was applied. */
const NOT_MIGRATED = new Set(['42P01', '42703', 'PGRST204', 'PGRST205']);
export const NOT_MIGRATED_MESSAGE = 'This part of the suite needs a database update that has not been applied yet. Ask the owner to apply it.';

/**
 * Tables whose inserts row-level security decides with one capability alone, so a refused one can name it. Names are the
 * catalogue's (public.capabilities). A table gated by more than that (a role AND a capability) stays out: naming one would mislead.
 */
const NEEDED_PERMISSION: Record<string, string> = {
  budget_items: 'Edit the budget',
  expenses: 'Edit the budget',
  vendors: 'Edit the budget',
  project_documents: 'Edit paperwork',
  character_castings: 'Decide casting',
  casting_candidates: 'Decide casting',
  casting_candidate_photos: 'Decide casting',
  casting_candidate_tapes: 'Decide casting',
  casting_tape_requests: 'Decide casting',
  casting_tape_submissions: 'Decide casting',
  casting_audition_days: 'Decide casting',
  casting_audition_slots: 'Decide casting',
};

/**
 * A fallback that stops at "Could not …" gains the next step, so a person is never left with only what went wrong
 * (3.89, design-language.md copy rule 5). One already naming a step (try again, ask, check) is kept as it is.
 */
export function withNextStep(fallback: string): string {
  if (/\b(try again|ask |check )/i.test(fallback)) return fallback;
  return `${fallback.replace(/[.\s]+$/, '')}. Try again.`;
}

/** The words to show for a failed call. */
export function describeFailure(error: { message: string; code?: string } | null, fallback: string): string {
  const code = error?.code;
  const raw = error?.message || '';
  if ((code && NOT_MIGRATED.has(code)) || /schema cache/i.test(raw)) return NOT_MIGRATED_MESSAGE;
  const internal = /violates|constraint|relation "|syntax|column "/i.test(raw);
  const refused = code === '42501' ? /row-level security policy for table "(\w+)"/.exec(raw)?.[1] : undefined;
  if (refused && Object.prototype.hasOwnProperty.call(NEEDED_PERMISSION, refused)) return `You don’t have permission to do that. It needs “${NEEDED_PERMISSION[refused]}”: ask the project’s owner.`;
  return (code && FRIENDLY[code]) || (code === '42501' && internal ? 'You don’t have permission to do that.' : null) || (internal ? withNextStep(fallback) : raw) || withNextStep(fallback);
}

function fail(error: { message: string; code?: string } | null, fallback: string): never {
  throw new StudioError(describeFailure(error, fallback), error?.code);
}

const byOrdinal = (a: SceneRow, b: SceneRow) => (a.ordinal ?? 0) - (b.ordinal ?? 0);

export function createStudioApi(db: Client) {
  async function listMedia(projectId: string): Promise<Media[]> {
    const { data, error } = await db.from('media').select('*').eq('project_id', projectId).order('created_at', { ascending: false });
    if (error) fail(error, 'Could not load the library');
    return data;
  }

  async function addLink(projectId: string, userId: string, input: { url: string; title?: string; notes?: string | null; board?: string | null }): Promise<Media> {
    const row = linkRow(projectId, userId, input);
    if (!row) throw new StudioError('That doesn’t look like a web address (it should start with https://).');
    const { data, error } = await db.from('media').insert(row).select('*').single();
    if (error) fail(error, 'Could not add the link');
    void logActivity('added an item to the library', 'media', data.id, { project_id: projectId });
    return data;
  }

  /** A written note in the library: a line, an idea, what someone said. Its words live in notes. */
  async function addNote(projectId: string, userId: string, input: { title?: string; text: string; board?: string | null }): Promise<Media> {
    const note = noteRow(projectId, userId, input);
    if (!note) throw new StudioError('Write something first.');
    const { data, error } = await db.from('media').insert(note.row).select('*').single();
    if (error) fail(error, 'Could not save the note');
    void logActivity('added an item to the library', 'media', data.id, { project_id: projectId });
    return data;
  }

  /** Pins from a Pinterest board, as image items on one board of the library (their pin page in the notes). */
  async function addPins(projectId: string, userId: string, pins: Array<{ title: string; pinUrl: string; imageUrl: string }>, board: string | null): Promise<Media[]> {
    if (!pins.length) return [];
    const rows = pins.map((p) => ({
      project_id: projectId, kind: 'image' as const, created_by: userId,
      title: p.title.slice(0, 200), external_url: p.imageUrl,
      notes: `From Pinterest: ${p.pinUrl}`.slice(0, 5000),
      board: board?.trim().slice(0, 60) || null,
    }));
    const { data, error } = await db.from('media').insert(rows).select('*');
    if (error) fail(error, 'Could not add the pins');
    for (const media of data) void logActivity('added an item to the library', 'media', media.id, { project_id: projectId });
    return data;
  }

  /**
   * Uploads a file into the project's private folder, then records it. If the
   * record can't be written the file is removed again, so nothing is orphaned.
   */
  async function uploadFile(
    projectId: string,
    userId: string,
    file: Blob & { name: string },
    options: { title?: string; board?: string | null; meta?: MediaMeta } = {},
  ): Promise<Media> {
    const problem = uploadProblem(file);
    if (problem) throw new StudioError(problem);
    const kind = kindFromMime(file.type)!;
    const id = crypto.randomUUID();
    const path = `${projectId}/${id}/${safeFileName(file.name)}`;

    // The island shows the upload and how far along it is.
    const tracker = beginUpload(file.name, file.size);
    const up = await uploadWithProgress(db.storage.from(MEDIA_BUCKET), path, file, { contentType: file.type, upsert: false, cacheControl: '31536000' }, tracker.progress, (abort) => tracker.setCancel(abort))
      .finally(tracker.end);
    if (up.error) throw new StudioError(`Upload failed: ${up.error.message}`);

    const { data, error } = await db
      .from('media')
      .insert({
        id,
        project_id: projectId,
        kind,
        title: (options.title?.trim() || titleFromFileName(file.name)).slice(0, 200),
        board: options.board?.trim() || null,
        storage_path: path,
        mime_type: file.type,
        size_bytes: file.size,
        width: options.meta?.width ?? null,
        height: options.meta?.height ?? null,
        duration_seconds: options.meta?.duration_seconds ?? null,
        created_by: userId,
      })
      .select('*')
      .single();
    if (error) {
      await db.storage.from(MEDIA_BUCKET).remove([path]);
      fail(error, 'Could not save the upload');
    }
    void logActivity('uploaded an item to the library', 'media', data.id, { project_id: projectId });
    return data;
  }

  async function updateMedia(id: string, patch: Partial<Pick<Media, 'title' | 'notes' | 'board' | 'shared' | 'lifecycle'>>): Promise<Media> {
    const clean = { ...patch };
    if (clean.title !== undefined) clean.title = (clean.title || '').trim().slice(0, 200);
    if (clean.board !== undefined) clean.board = clean.board?.trim() || null;
    const { data, error } = await db.from('media').update(clean).eq('id', id).select('*').maybeSingle();
    if (error) fail(error, 'Could not save the change');
    if (!data) throw new StudioError('That item no longer exists, or you can’t edit it.');
    return data;
  }

  /** Deletes the record first (the source of truth), then its file. */
  async function deleteMedia(media: Pick<Media, 'id' | 'storage_path'>, opts: { keepFile?: boolean } = {}): Promise<void> {
    const { data, error } = await db.from('media').delete().eq('id', media.id).select('id');
    if (error) fail(error, 'Could not delete');
    if (!data.length) throw new StudioError('Only the person who added this, or the project owner, can delete it.');
    if (media.storage_path && !opts.keepFile) await db.storage.from(MEDIA_BUCKET).remove([media.storage_path]);
  }

  /** Short-lived URLs for private files, keyed by storage path. */
  async function signedUrls(paths: string[], expiresInSeconds = 3600): Promise<Record<string, string>> {
    const unique = Array.from(new Set(paths.filter(Boolean)));
    if (!unique.length) return {};
    const { data, error } = await db.storage.from(MEDIA_BUCKET).createSignedUrls(unique, expiresInSeconds);
    if (error) fail(error, 'Could not load files');
    const out: Record<string, string> = {};
    for (const row of data) if (row.path && row.signedUrl && !row.error) out[row.path] = row.signedUrl;
    return out;
  }

  // ── Scene index ──────────────────────────────────────────────────────────

  async function listScenes(scriptId: string, opts: { includeRemoved?: boolean; includeOmitted?: boolean } = {}): Promise<SceneRow[]> {
    let q = db.from('scenes').select('*').eq('script_id', scriptId);
    if (!opts.includeRemoved) q = q.is('removed_at', null);
    if (!opts.includeRemoved && !opts.includeOmitted) q = q.eq('omitted', false);
    const { data, error } = await q;
    if (error) fail(error, 'Could not load scenes');
    return data.sort(byOrdinal);
  }

  /** scene id → the upper-case names of its linked characters (its cast), sorted. */
  async function listSceneCastNames(sceneIds: string[]): Promise<Map<string, string[]>> {
    const out = new Map<string, string[]>();
    if (sceneIds.length === 0) return out;
    const { data, error } = await db.from('scene_characters').select('scene_id, characters(name)').in('scene_id', sceneIds);
    if (error) fail(error, 'Could not load scene casts');
    for (const r of (data ?? []) as Array<{ scene_id: string; characters: { name: string } | null }>) {
      const name = r.characters?.name?.trim().toUpperCase();
      if (name) out.set(r.scene_id, [...(out.get(r.scene_id) ?? []), name].sort());
    }
    return out;
  }

  async function listProjectScenes(projectId: string, opts: { omitted?: boolean } = {}): Promise<SceneRow[]> {
    const { data, error } = await db.from('scenes').select('*').eq('project_id', projectId).is('removed_at', null).eq('omitted', !!opts.omitted);
    if (error) fail(error, 'Could not load scenes');
    return data.sort(byOrdinal);
  }

  /**
   * Brings the script's scene index in line with its parsed scenes and returns
   * the active scenes in script order. Retries if another device synced first.
   */
  async function syncScriptScenes(scriptId: string, parsed: ParsedSceneInput[]): Promise<SceneRow[]> {
    for (let attempt = 0; attempt < 4; attempt++) {
      const rows = await listScenes(scriptId, { includeRemoved: true });
      const cast = await listSceneCastNames(rows.map((r) => r.id));
      // An omitted scene is out of the text: to the plan it is a removed one (it can come back by its heading), and the
      // server leaves it out of the index it checks, as this does.
      const existing = rows.map((r) => ({ ...r, removed_at: r.removed_at ?? (r.omitted ? 'omitted' : null), cast: cast.get(r.id) ?? [] }));
      const plan = planSceneSync(existing, parsed, () => crypto.randomUUID());
      if (!plan.changed) return rows.filter((s) => !s.removed_at && !s.omitted).sort(byOrdinal);
      const { error } = await db.rpc('sync_script_scenes', {
        p_script_id: scriptId,
        p_base_ids: plan.baseIds,
        p_scenes: plan.scenes,
      });
      if (!error) return listScenes(scriptId);
      if (error.code !== '40001') fail(error, 'Could not update the scene list');
    }
    throw new StudioError('The scene list kept changing on another device — try again in a moment.', '40001');
  }

  async function updateScene(id: string, patch: Partial<Pick<SceneRow, 'note' | 'color' | 'shoot_day' | 'status' | 'read_seconds' | 'read_at'>>): Promise<SceneRow> {
    const { data, error } = await db.from('scenes').update(patch).eq('id', id).select('*').maybeSingle();
    if (error) fail(error, 'Could not save the scene');
    if (!data) throw new StudioError('That scene no longer exists, or you can’t edit it.');
    return data;
  }

  /**
   * Writes the patch only if the scene still holds what `expected` says, in one statement, so nothing can slip in between.
   * The undo of a move or a status change uses it, so it never overwrites a newer change (another device's, or a later one
   * of your own). Null when the scene has changed since, or is gone, or you can't edit it.
   */
  async function updateSceneIf(
    id: string,
    expected: Partial<Pick<SceneRow, 'shoot_day' | 'status'>>,
    patch: Partial<Pick<SceneRow, 'shoot_day' | 'status'>>,
  ): Promise<SceneRow | null> {
    let q = db.from('scenes').update(patch).eq('id', id);
    for (const [col, val] of Object.entries(expected)) q = val === null || val === undefined ? q.is(col, null) : q.eq(col, val);
    const { data, error } = await q.select('*').maybeSingle();
    if (error) fail(error, 'Could not save the scene');
    return data;
  }

  // ── Shot list ────────────────────────────────────────────────────────────

  async function listShots(projectId: string): Promise<Shot[]> {
    const { data, error } = await db.from('shots').select('*').eq('project_id', projectId);
    if (error) fail(error, 'Could not load the shot list');
    return data;
  }

  async function addShot(projectId: string, sceneId: string, existing: Shot[], description = ''): Promise<Shot> {
    const { data, error } = await db.from('shots').insert({
      project_id: projectId,
      scene_id: sceneId,
      shot_number: nextShotNumber(existing),
      description: description || null,
      order_index: existing.reduce((m, x) => Math.max(m, x.order_index ?? 0), -1) + 1,
    }).select('*').single();
    if (error) fail(error, 'Could not add the shot');
    return data;
  }

  async function updateShot(id: string, patch: ShotPatch): Promise<Shot> {
    const { data, error } = await db.from('shots').update(patch).eq('id', id).select('*').maybeSingle();
    if (error) fail(error, 'Could not save the shot');
    if (!data) throw new StudioError('That shot no longer exists, or you can’t edit it.');
    return data;
  }

  /** Puts a deleted shot back as it was (same id), for Undo. */
  async function restoreShot(shot: Shot, logIds: string[] = []): Promise<Shot> {
    const { data, error } = await db.from('shots').insert(shot).select('*').single();
    if (error) fail(error, 'Could not bring the shot back');
    // Deleting a shot unlinks the set-log entries that named it (the foreign key sets them to null): link them back.
    if (logIds.length) {
      const { error: relink } = await db.from('set_log').update({ shot_id: shot.id }).in('id', logIds);
      if (relink) throw new StudioError('The shot is back, but its set-log entries could not be linked to it again.');
    }
    return data;
  }

  /** The set-log entries that name a shot, read before it is deleted so Undo can link them back. */
  async function shotLogIds(shotId: string): Promise<string[]> {
    const { data, error } = await db.from('set_log').select('id').eq('shot_id', shotId);
    if (error) return [];
    return (data ?? []).map((r: { id: string }) => r.id);
  }

  async function deleteShot(id: string): Promise<void> {
    const { error } = await db.from('shots').delete().eq('id', id);
    if (error) fail(error, 'Could not delete the shot');
  }

  /** Puts a scene's shots in this order (order_index 0…n), writing only the ones that move. */
  async function reorderShots(ordered: Pick<Shot, 'id' | 'order_index'>[]): Promise<void> {
    for (let i = 0; i < ordered.length; i++) {
      if (ordered[i].order_index === i) continue;
      const { error } = await db.from('shots').update({ order_index: i }).eq('id', ordered[i].id);
      if (error) fail(error, 'Could not reorder the shots');
    }
  }

  /** Which script line each shot came from, for shots made from "Shot" margin notes. */
  async function listShotNotes(projectId: string): Promise<ShotNote[]> {
    const { data, error } = await db.from('script_annotations')
      .select('id, script_id, line_index, text, routed_id')
      .eq('project_id', projectId).eq('routed_table', 'shots').not('routed_id', 'is', null);
    if (error) fail(error, 'Could not load where the shots come from');
    return data as ShotNote[];
  }

  // ── Call sheets ──────────────────────────────────────────────────────────

  async function listCallSheets(projectId: string): Promise<CallSheet[]> {
    const { data, error } = await db.from('call_sheets').select('*').eq('project_id', projectId);
    if (error) fail(error, 'Could not load call sheets');
    return data;
  }

  /** Creates the day's sheet on first save; later saves change only the given fields. */
  async function saveCallSheet(projectId: string, day: number, patch: CallSheetPatch): Promise<CallSheet> {
    const { data, error } = await db.from('call_sheets')
      .upsert({ project_id: projectId, shoot_day: day, ...patch }, { onConflict: 'project_id,shoot_day' })
      .select('*').single();
    if (error) fail(error, 'Could not save the call sheet');
    return data;
  }

  async function listCalls(projectId: string): Promise<CallSheetCall[]> {
    const { data, error } = await db.from('call_sheet_calls').select('*').eq('project_id', projectId);
    if (error) fail(error, 'Could not load call times');
    return data;
  }

  /**
   * Sets one person's call on a sheet. An empty time and remark clears it.
   * Returns the saved row, or null when cleared.
   */
  async function saveCall(
    sheet: Pick<CallSheet, 'id' | 'project_id'>, target: CallTarget, existing: CallSheetCall | undefined,
    fields: { call_time: string | null; remarks: string | null; role_label?: string | null },
  ): Promise<CallSheetCall | null> {
    if (!fields.call_time && !fields.remarks) {
      if (existing) {
        const { error } = await db.from('call_sheet_calls').delete().eq('id', existing.id);
        if (error) fail(error, 'Could not clear the call');
      }
      return null;
    }
    const q = existing
      ? db.from('call_sheet_calls').update(fields).eq('id', existing.id)
      : db.from('call_sheet_calls').insert({ call_sheet_id: sheet.id, project_id: sheet.project_id, ...target, ...fields });
    const { data, error } = await q.select('*').single();
    if (error) fail(error, 'Could not save the call');
    return data;
  }

  /** Undo of editing one field of a call sheet: puts the earlier value back unless the field changed again since (then it refuses). */
  async function revertSheetField(before: CallSheet, after: CallSheet, key: keyof CallSheetPatch): Promise<CallSheet> {
    const was = (before as unknown as Record<string, string | null>)[key] ?? null;
    const now = (after as unknown as Record<string, string | null>)[key] ?? null;
    let q = db.from('call_sheets').update({ [key]: was } as CallSheetPatch).eq('id', after.id);
    q = now === null ? q.is(key, null) : q.eq(key, now);
    const { data, error } = await q.select('*').maybeSingle();
    if (error) fail(error, 'Could not undo the change');
    if (!data) throw new UndoRefused('That changed since, so it was left as it is.');
    return data;
  }

  /** Narrows a call query to a row that still holds these times and remarks (a call has no change stamp, so its values stand in). */
  function sameCall<Q extends { eq: (c: string, v: string) => Q; is: (c: string, v: null) => Q }>(q: Q, row: CallSheetCall): Q {
    let out = q;
    for (const k of ['call_time', 'remarks', 'role_label'] as const) out = row[k] === null ? out.is(k, null) : out.eq(k, row[k] as string);
    return out;
  }

  /** Undo of clearing a call: puts the same row back (its own id). Refuses when a call for that person is there again. */
  async function restoreCall(row: CallSheetCall): Promise<CallSheetCall> {
    const { data, error } = await db.from('call_sheet_calls').insert(row).select('*').single();
    if (error) {
      if (error.code === '23505') throw new UndoRefused('That call was set again since.');
      fail(error, 'Could not bring the call back');
    }
    return data;
  }

  /** Undo of changing a call: puts the earlier times back, unless it was changed again since (then it refuses, never overwrites). */
  async function revertCall(before: CallSheetCall, after: CallSheetCall): Promise<CallSheetCall> {
    const { data, error } = await sameCall(db.from('call_sheet_calls')
      .update({ call_time: before.call_time, remarks: before.remarks, role_label: before.role_label }).eq('id', after.id), after).select('*').maybeSingle();
    if (error) fail(error, 'Could not undo the change');
    if (!data) throw new UndoRefused('That call changed since, so it was left as it is.');
    return data;
  }

  /** Undo of adding a call: removes it, unless it was changed since. */
  async function removeCallIf(row: CallSheetCall): Promise<void> {
    const { data, error } = await sameCall(db.from('call_sheet_calls').delete().eq('id', row.id), row).select('id');
    if (error) fail(error, 'Could not undo the call');
    if (!data.length) throw new UndoRefused('That call changed since, so it was left as it is.');
  }

  /** Owner and leads: sends the sheet to the production as the next version. */
  async function issueCallSheet(sheetId: string, note?: string): Promise<CallSheet> {
    const { data, error } = await db.rpc('issue_call_sheet', { p_sheet: sheetId, p_note: note?.trim() || undefined });
    if (error) fail(error, 'Could not issue the call sheet');
    void logActivity(`issued the call sheet for day ${data.shoot_day} (v${data.version})`, 'call_sheet', data.id, { project_id: data.project_id });
    return data as CallSheet;
  }

  /** "Got it": confirms the version the caller has seen. Returns that version. */
  async function ackCallSheet(sheetId: string): Promise<number> {
    const { data, error } = await db.rpc('ack_call_sheet', { p_sheet: sheetId });
    if (error) fail(error, 'Could not confirm the call sheet');
    return data as number;
  }

  async function listCallSheetAcks(projectId: string): Promise<CallSheetAck[]> {
    const { data, error } = await db.from('call_sheet_acks').select('*').eq('project_id', projectId);
    if (error) fail(error, 'Could not load confirmations');
    return data;
  }

  /**
   * Everything the crew's call sheet page shows, for the person viewing it:
   * the sheet, its calls, the day's scenes, who's who (crew and the owner),
   * the roles they're cast in and the version they last confirmed. Null when
   * the sheet doesn't exist or they aren't on the production (RLS).
   */
  /**
   * Every call sheet that has been issued on the projects the person is on, with their own call on each: what a performer or
   * a crew member opens to see "where do I need to be, and when". Read through RLS, so only productions they belong to.
   */
  async function listMyCalls(userId: string): Promise<MyCall[]> {
    const { data: sheets, error } = await db.from('call_sheets').select('*').gt('version', 0)
      .order('shoot_date', { ascending: true, nullsFirst: false }).order('shoot_day', { ascending: true }).limit(120);
    if (error) fail(error, 'Could not load your calls');
    if (!sheets?.length) return [];
    const projectIds = Array.from(new Set(sheets.map((x) => x.project_id)));
    const [p, cast, ack] = await Promise.all([
      db.from('projects').select('id, title').in('id', projectIds),
      db.from('character_castings').select('project_id, character_id, character_name, characters(name)').in('project_id', projectIds).eq('crew_user_id', userId),
      db.from('call_sheet_acks').select('call_sheet_id, version').in('call_sheet_id', sheets.map((x) => x.id)).eq('user_id', userId),
    ]);
    for (const r of [p, cast, ack]) if (r.error) fail(r.error, 'Could not load your calls');
    const title = new Map((p.data ?? []).map((x) => [x.id, x.title]));
    const acked = new Map((ack.data ?? []).map((x) => [x.call_sheet_id, x.version]));
    const roles = new Map<string, { as: string[]; ids: string[] }>();
    for (const c of cast.data ?? []) {
      const r = roles.get(c.project_id) ?? { as: [], ids: [] };
      r.as.push((c.characters?.name ?? c.character_name).trim().toUpperCase());
      r.ids.push(c.character_id ?? '');
      roles.set(c.project_id, r);
    }
    return sheets.map((sheet) => {
      const snap = toSnapshot(sheet.issued);
      const r = roles.get(sheet.project_id);
      return {
        sheet,
        project: { id: sheet.project_id, title: title.get(sheet.project_id) ?? 'A project' },
        mine: snap ? callFor(snap, userId, r?.as ?? [], r?.ids ?? []) : null,
        acked: acked.get(sheet.id) ?? null,
      };
    });
  }

  async function getCallSheetView(sheetId: string, userId: string): Promise<CallSheetView | null> {
    const { data: sheet, error } = await db.from('call_sheets').select('*').eq('id', sheetId).maybeSingle();
    if (error) fail(error, 'Could not load the call sheet');
    if (!sheet) return null;
    const [p, cl, sc, crew, cast, ack, places] = await Promise.all([
      db.from('projects').select('id, title, creator_id, logo_url').eq('id', sheet.project_id).maybeSingle(),
      db.from('call_sheet_calls').select('*').eq('call_sheet_id', sheet.id),
      // The day's scenes are those linked to the sheet's day (its record), not those that happen to carry its number; a sheet with no link falls back to the number.
      (() => {
        const q = db.from('scenes').select('id, scene_number, scene_label, ordinal, script_id, heading, title, location, location_id, est_duration, scene_characters(characters(name))')
          .eq('project_id', sheet.project_id);
        return (sheet.shoot_day_id ? q.eq('shoot_day_id', sheet.shoot_day_id) : q.eq('shoot_day', sheet.shoot_day)).is('removed_at', null).eq('omitted', false).order('scene_number');
      })(),
      db.from('project_crew').select('user_id, craft, profiles!project_crew_user_id_fkey(username)').eq('project_id', sheet.project_id),
      db.from('character_castings').select('character_id, character_name, characters(name)').eq('project_id', sheet.project_id).eq('crew_user_id', userId),
      db.from('call_sheet_acks').select('version').eq('call_sheet_id', sheet.id).eq('user_id', userId).maybeSingle(),
      db.from('project_locations').select('id, name').eq('project_id', sheet.project_id),
    ]);
    for (const r of [p, cl, sc, crew, cast, ack, places]) if (r.error) fail(r.error, 'Could not load the call sheet');
    // A scene's place is its linked location's current name (the heading's own place is the fallback), with the room it shoots in.
    const placeOf = placeResolver(places.data ?? []);
    const people = new Map<string, CallSheetPerson>();
    for (const m of crew.data ?? []) people.set(m.user_id, { id: m.user_id, username: m.profiles?.username ?? 'Crew', craft: m.craft });
    if (p.data && !people.has(p.data.creator_id)) {
      const { data: owner, error: ownerError } = await db.from('profiles').select('id, username').eq('id', p.data.creator_id).maybeSingle();
      if (ownerError) fail(ownerError, 'Could not load the call sheet');
      if (owner) people.set(owner.id, { id: owner.id, username: owner.username, craft: 'Producer' });
    }
    return {
      sheet,
      calls: cl.data ?? [],
      project: p.data ?? null,
      scenes: (sc.data ?? []).map(({ scene_characters, location_id, ...scene }) => ({ ...scene, location: placeWithSet({ location: scene.location, location_id }, placeOf), cast: sceneCast(scene_characters) })),
      people,
      castAs: (cast.data ?? []).map((r) => (r.characters?.name ?? r.character_name).trim().toUpperCase()),
      castIds: (cast.data ?? []).map((r) => r.character_id ?? ''),
      acked: ack.data?.version ?? null,
    };
  }

  // ── Locations ────────────────────────────────────────────────────────────

  async function listLocations(projectId: string): Promise<ProjectLocation[]> {
    const { data, error } = await db.from('project_locations').select('*').eq('project_id', projectId);
    if (error) fail(error, 'Could not load locations');
    return data;
  }

  /** Creates the location's record on first save (keyed by its name); later saves change only the given fields. */
  async function saveLocation(projectId: string, name: string, patch: LocationPatch): Promise<ProjectLocation> {
    const { data, error } = await db.from('project_locations')
      .upsert({ project_id: projectId, name: name.trim().toUpperCase(), ...patch }, { onConflict: 'project_id,name' })
      .select('*').single();
    if (error) fail(error, 'Could not save the location');
    return data;
  }

  /** Renames a place. Every scene linked to it follows; headings in the script keep their own words. */
  async function renameLocation(id: string, name: string): Promise<ProjectLocation> {
    const next = name.trim().toUpperCase();
    if (!next) throw new Error('A location needs a name');
    const { data, error } = await db.from('project_locations').update({ name: next }).eq('id', id).select('*').single();
    if (error) {
      if (error.code === '23505') throw new Error(`There is already a location called ${next}`);
      if (error.code === 'PGRST116') throw new Error('That location is gone, or you can’t change it');
      fail(error, 'Could not rename the location');
    }
    return data;
  }

  async function deleteLocation(id: string): Promise<void> {
    const { error } = await db.from('project_locations').delete().eq('id', id);
    if (error) fail(error, 'Could not remove the location');
  }

  // ── Shoot days ───────────────────────────────────────────────────────────

  async function listShootDays(projectId: string): Promise<ShootDay[]> {
    const { data, error } = await db.from('shoot_days').select('*').eq('project_id', projectId).order('day_number');
    if (error) fail(error, 'Could not load the shoot days');
    return data;
  }

  /** Sets (or clears) a day's date, making the day if nothing is scheduled on it yet. Its call sheet takes the same date. */
  async function setShootDayDate(projectId: string, dayNumber: number, date: string | null): Promise<ShootDay> {
    const { data, error } = await db.from('shoot_days')
      .upsert({ project_id: projectId, day_number: dayNumber, shoot_date: date }, { onConflict: 'project_id,day_number' })
      .select('*').single();
    if (error) fail(error, 'Could not save the date');
    return data;
  }

  /**
   * Moves the work booked on day `from` (its scenes and its draft call sheet) to day `to`'s place; the days between
   * step one along. Day numbers and dates stay put. The database refuses a move that would shift a day with a sent
   * call sheet (`move_shoot_day`, 55000), and the message names that day.
   */
  async function moveShootDay(projectId: string, from: number, to: number): Promise<void> {
    const { error } = await db.rpc('move_shoot_day', { p_project: projectId, p_from: from, p_to: to });
    if (error) fail(error, error.code === '55000' ? error.message : 'Could not move the day');
  }

  // ── Story time and continuity ────────────────────────────────────────────

  async function listCharacters(projectId: string): Promise<StoryCharacter[]> {
    const { data, error } = await db.from('characters').select('id, name').eq('project_id', projectId).order('name');
    if (error) fail(error, 'Could not load the characters');
    return data;
  }

  /** Who is in which scene, as links by id. */
  async function listSceneCharacters(projectId: string): Promise<SceneCharacter[]> {
    const { data, error } = await db.from('scene_characters').select('scene_id, character_id, project_id').eq('project_id', projectId);
    if (error) fail(error, 'Could not load who is in each scene');
    return data;
  }

  async function listSceneStates(projectId: string): Promise<SceneState[]> {
    const { data, error } = await db.from('scene_states').select('*').eq('project_id', projectId);
    if (error) fail(error, 'Could not load continuity');
    return data;
  }

  // ── What a person tells the reader ───────────────────────────────────────

  async function listReadingCorrections(projectId: string): Promise<ReadingCorrection[]> {
    const { data, error } = await db.from('reading_corrections').select('*').eq('project_id', projectId).order('created_at');
    if (error) fail(error, 'Could not load what the reader has been told');
    return data;
  }

  /** One verdict per name: saying the opposite replaces the old one. */
  async function setReadingCorrection(projectId: string, name: string, kind: 'not_character' | 'character'): Promise<ReadingCorrection> {
    const { data, error } = await db.from('reading_corrections')
      .upsert({ project_id: projectId, name: name.trim().toUpperCase(), kind }, { onConflict: 'project_id,name' })
      .select('*').single();
    if (error) fail(error, 'Could not save that');
    forgetReadingContext();
    return data;
  }

  async function removeReadingCorrection(id: string): Promise<void> {
    const { error } = await db.from('reading_corrections').delete().eq('id', id);
    if (error) fail(error, 'Could not take that back');
    forgetReadingContext();
  }


  // ── Mood boards ──────────────────────────────────────────────────────────
  async function listMoodBoards(projectId: string): Promise<MoodBoard[]> {
    const { data, error } = await db.from('mood_boards').select('*').eq('project_id', projectId).order('created_at');
    if (error) fail(error, 'Could not load the mood boards');
    return data ?? [];
  }

  async function listMoodBoardItems(projectId: string): Promise<MoodBoardItem[]> {
    const { data, error } = await db.from('mood_board_items').select('*').eq('project_id', projectId).order('z').order('created_at');
    if (error) fail(error, 'Could not load the items on the boards');
    return data ?? [];
  }

  /** A new board; a template starts it with its note cards. Returns the board and the cards it started with. */
  async function createMoodBoard(projectId: string, userId: string, name: string, template: BoardTemplate = 'free'): Promise<{ board: MoodBoard; items: MoodBoardItem[] }> {
    const clean = name.trim();
    if (!clean) throw new StudioError('Give the board a name.');
    if (clean.length > 120) throw new StudioError('Keep the name under 120 characters.');
    if (!isTemplate(template)) throw new StudioError('Pick one of the board types.');
    const { data: board, error } = await db.from('mood_boards').insert({ project_id: projectId, name: clean, template, created_by: userId }).select('*').single();
    if (error) fail(error, 'Could not make the board');
    const seed = templateSeed(template);
    if (!seed.length) return { board, items: [] };
    const { data: items, error: itemError } = await db.from('mood_board_items')
      .insert(seed.map((c, i) => ({ board_id: board.id, project_id: projectId, note: c.note, x: c.x, y: c.y, w: c.w, z: i, created_by: userId })))
      .select('*');
    if (itemError) fail(itemError, 'The board was made, but its starting cards were not');
    return { board, items: items ?? [] };
  }

  async function renameMoodBoard(id: string, name: string): Promise<MoodBoard> {
    const clean = name.trim();
    if (!clean) throw new StudioError('Give the board a name.');
    if (clean.length > 120) throw new StudioError('Keep the name under 120 characters.');
    const { data, error } = await db.from('mood_boards').update({ name: clean }).eq('id', id).select('*').single();
    if (error) fail(error, 'Could not rename the board');
    return data;
  }

  async function deleteMoodBoard(id: string): Promise<void> {
    const { data, error } = await db.from('mood_boards').delete().eq('id', id).select('id');
    if (error) fail(error, 'Could not delete the board');
    if (!data?.length) throw new StudioError('Could not delete the board: you may not edit it.');
  }

  /** Who sees and edits a board. Only people who shape the project may change it (the policy refuses anyone else). */
  async function setBoardAccess(id: string, access: BoardAccess): Promise<MoodBoard> {
    if (!isBoardAccess(access)) throw new StudioError('Pick who can see and edit the board.');
    const { data, error } = await db.from('mood_boards').update({ access }).eq('id', id).select('*').single();
    if (error) fail(error, 'Could not change who can edit the board');
    return data;
  }

  async function listMoodBoardPins(projectId: string): Promise<MoodBoardPin[]> {
    const { data, error } = await db.from('mood_board_pins').select('*').eq('project_id', projectId).order('created_at');
    if (error) fail(error, 'Could not load the pins');
    return data ?? [];
  }

  /** A note pinned to a spot (percent of the card) on a board card. */
  async function addBoardPin(item: Pick<MoodBoardItem, 'id' | 'project_id'>, userId: string, spot: { x: number; y: number }, text: string, crewOnly = false): Promise<MoodBoardPin> {
    const clean = text.trim();
    if (!clean) throw new StudioError('Write what the pin says.');
    if (clean.length > 500) throw new StudioError('Keep a pin under 500 characters.');
    const { data, error } = await db.from('mood_board_pins').insert({ item_id: item.id, project_id: item.project_id, x: spot.x, y: spot.y, text: clean, created_by: userId, crew_only: crewOnly }).select('*').single();
    if (error) fail(error, 'Could not pin that');
    return data;
  }

  async function updateBoardPin(id: string, patch: { text?: string; x?: number; y?: number; crew_only?: boolean }): Promise<MoodBoardPin> {
    const next = { ...patch };
    if (next.text !== undefined) {
      next.text = next.text.trim();
      if (!next.text || next.text.length > 500) throw new StudioError('A pin needs 1 to 500 characters.');
    }
    const { data, error } = await db.from('mood_board_pins').update(next).eq('id', id).select('*').single();
    if (error) fail(error, 'Could not save the pin');
    return data;
  }

  async function removeBoardPin(id: string): Promise<void> {
    const { data, error } = await db.from('mood_board_pins').delete().eq('id', id).select('id');
    if (error) fail(error, 'Could not remove the pin');
    if (!data?.length) throw new StudioError('Could not remove the pin: you may not edit this board.');
  }

  /** Library items onto a board, each in the next free spot. */
  async function addBoardMedia(board: Pick<MoodBoard, 'id' | 'project_id'>, userId: string, mediaIds: string[], existing: readonly MoodBoardItem[]): Promise<MoodBoardItem[]> {
    if (!mediaIds.length) return [];
    const placed: Array<{ x: number; y: number; w: number }> = existing.map((i) => ({ x: i.x, y: i.y, w: i.w }));
    const top = existing.reduce((m, i) => Math.max(m, i.z), -1);
    const rows = mediaIds.map((media_id, i) => {
      const spot = nextSpot(placed, SIZES.medium);
      placed.push({ ...spot, w: SIZES.medium });
      return { board_id: board.id, project_id: board.project_id, media_id, x: spot.x, y: spot.y, w: SIZES.medium, z: top + 1 + i, created_by: userId };
    });
    const { data, error } = await db.from('mood_board_items').insert(rows).select('*');
    if (error) fail(error, 'Could not add that to the board');
    return data ?? [];
  }

  async function addBoardNote(board: Pick<MoodBoard, 'id' | 'project_id'>, userId: string, text: string, existing: readonly MoodBoardItem[]): Promise<MoodBoardItem> {
    const note = text.trim();
    if (!note) throw new StudioError('Write something first.');
    if (note.length > 1000) throw new StudioError('Keep a note card under 1,000 characters.');
    const spot = nextSpot(existing.map((i) => ({ x: i.x, y: i.y, w: i.w })), SIZES.medium);
    const top = existing.reduce((m, i) => Math.max(m, i.z), -1);
    const { data, error } = await db.from('mood_board_items').insert({ board_id: board.id, project_id: board.project_id, note, ...spot, w: SIZES.medium, z: top + 1, created_by: userId }).select('*').single();
    if (error) fail(error, 'Could not add the note');
    return data;
  }

  async function updateBoardItem(id: string, patch: Partial<Pick<MoodBoardItem, 'x' | 'y' | 'w' | 'z' | 'note'>>): Promise<MoodBoardItem> {
    const next = { ...patch };
    if (next.x !== undefined && next.y !== undefined) {
      const c = clampPoint(next.x, next.y, next.w ?? SIZES.medium);
      next.x = c.x;
      next.y = c.y;
    }
    if (next.note !== undefined && (!next.note?.trim() || next.note.length > 1000)) throw new StudioError('A note card needs 1 to 1,000 characters.');
    const { data, error } = await db.from('mood_board_items').update(next).eq('id', id).select('*').single();
    if (error) fail(error, 'Could not save that change');
    return data;
  }


  /** The board's share link, if it has one (only people who shape the project can read it). */
  async function getBoardShare(boardId: string): Promise<MoodBoardShare | null> {
    const { data, error } = await db.from('mood_board_shares').select('*').eq('board_id', boardId).maybeSingle();
    if (error) fail(error, 'Could not read the board link');
    return data;
  }

  /** `expiry`: a number of days, counted by the database's clock; `{ until }` keeps an existing moment (a rotated link); null = never expires. */
  async function shareBoard(board: Pick<MoodBoard, 'id' | 'project_id'>, userId: string, expiry: number | { until: string } | null = null): Promise<MoodBoardShare> {
    const when = expiry == null ? {} : typeof expiry === 'number' ? { expiry_days: expiry } : { expires_at: expiry.until };
    const { data, error } = await db.from('mood_board_shares').insert({ board_id: board.id, project_id: board.project_id, created_by: userId, ...when }).select('*').single();
    if (error) fail(error, 'Could not make the board link');
    return data;
  }

  /** Set (a number of days from now, by the database's clock) or clear (null) when the link stops working. Throws if nothing changed (no right to, or no link). */
  async function setBoardShareExpiry(boardId: string, expiryDays: number | null): Promise<MoodBoardShare> {
    const { data, error } = await db.from('mood_board_shares').update(expiryDays == null ? { expires_at: null } : { expiry_days: expiryDays }).eq('board_id', boardId).select('*').maybeSingle();
    if (error) fail(error, 'Could not change when the link expires');
    if (!data) throw new Error(withNextStep('Could not change when the link expires'));
    return data;
  }

  /** Close the link: the address stops working at once. */
  async function closeBoardShare(boardId: string): Promise<void> {
    const { error } = await db.from('mood_board_shares').delete().eq('board_id', boardId);
    if (error) fail(error, 'Could not close the board link');
  }

  /** A new address: the old one stops working at once. */
  async function newBoardLink(board: Pick<MoodBoard, 'id' | 'project_id'>, userId: string, expiresAt: string | null = null): Promise<MoodBoardShare> {
    await closeBoardShare(board.id);
    return shareBoard(board, userId, expiresAt ? { until: expiresAt } : null);
  }

  /** What a board's public link reads (anyone holding the token; null for a wrong or closed link). */
  async function getSharedBoard(token: string): Promise<SharedBoard | null> {
    const { data, error } = await db.rpc('get_shared_board', { p_token: token });
    if (error) fail(error, 'Could not load the shared board');
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    return data as unknown as SharedBoard;
  }

  async function removeBoardItem(id: string): Promise<void> {
    const { error } = await db.from('mood_board_items').delete().eq('id', id);
    if (error) fail(error, 'Could not take that off the board');
  }

  /** With the row's `id`: a Realtime DELETE names only the primary key, so the live list is keyed by it (BACKLOG 3.65). */
  async function listLineOverrides(scriptId: string): Promise<{ id: string; line_index: number; forced_type: string; line_text?: string | null }[]> {
    const { data, error } = await (db as any).from('reading_line_overrides').select('id, line_index, forced_type, line_text').eq('script_id', scriptId).order('line_index');
    if (error) fail(error, 'Could not load line overrides');
    return data ?? [];
  }

  /** `lineText` is the line's own text: it lets the override follow the line when lines are added or removed above it. */
  async function setLineOverride(projectId: string, scriptId: string, lineIndex: number, forcedType: string, lineText?: string | null): Promise<void> {
    const { error } = await (db as any).from('reading_line_overrides')
      .upsert({ project_id: projectId, script_id: scriptId, line_index: lineIndex, forced_type: forcedType, line_text: lineText?.trim() ? lineText.trim().slice(0, 2000) : null }, { onConflict: 'project_id,script_id,line_index' });
    if (error) fail(error, 'Could not save the line override');
    forgetReadingContext(scriptId);
  }

  async function removeLineOverride(projectId: string, scriptId: string, lineIndex: number): Promise<void> {
    const { error } = await (db as any).from('reading_line_overrides').delete().eq('project_id', projectId).eq('script_id', scriptId).eq('line_index', lineIndex);
    if (error) fail(error, 'Could not remove the line override');
    forgetReadingContext(scriptId);
  }

  /**
   * What the rest of the suite knows about a script's project, as the reader takes it (lib/scriptos/suite-priors.ts): this script's
   * character bible and which entries have a look-board, the project's breakdown elements with their category, and the roles with
   * casting candidates, and (a weaker prior) what the caller has tagged as things in their other projects (`breakdown_memory`, which is
   * the caller's own). Read under the caller's own access, from tables every person who can open the project's script reads the
   * same way (the bible by the script; the rest by the project), so the editor and the Studio build one scene index. A part that
   * fails to load is left out (`failed` names it) rather than the script read without any context.
   */
  async function listSuitePriorRows(projectId: string, scriptId: string): Promise<SuiteRows & { failed: string[] }> {
    const failed: string[] = [];
    // Every read is paged: the server caps one answer (max_rows), and a prop left on the second page would be read as a speaker.
    const PAGE = 1000;
    const part = async <T,>(name: string, run: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message?: string } | null }>): Promise<T[]> => {
      try {
        const rows: T[] = [];
        for (let from = 0; ; from += PAGE) {
          const { data, error } = await run(from, from + PAGE - 1);
          if (error) throw error;
          rows.push(...(data ?? []));
          if ((data?.length ?? 0) < PAGE) return rows;
        }
      } catch { failed.push(name); return []; }
    };
    // breakdown_memory() answers at most 5000 rows, in one call, so it is not paged.
    const memoryPart = async (): Promise<Array<{ name: string; category_key: string; projects: number }>> => {
      try {
        const { data, error } = await db.rpc('breakdown_memory', { p_exclude: projectId });
        if (error) throw error;
        return data ?? [];
      } catch { return []; } // the reader's own weaker prior: reading without it reads as before, so it is not a failed part
    };
    const [bible, lookBoards, categories, elements, candidates, memory] = await Promise.all([
      part('bible', (a, b) => db.from('script_characters').select('id, name, full_name, age, description, backstory, motivation, arc, relationships, notes').eq('script_id', scriptId).order('id').range(a, b)),
      part('look-boards', (a, b) => db.from('character_media').select('character_id').eq('project_id', projectId).order('character_id').order('media_id').range(a, b)),
      part('breakdown', (a, b) => db.from('breakdown_categories').select('id, key, label').eq('project_id', projectId).order('id').range(a, b)),
      part('breakdown', (a, b) => db.from('breakdown_elements').select('name, category_id').eq('project_id', projectId).order('id').range(a, b)),
      part('casting', (a, b) => db.from('casting_candidates').select('character_name').eq('project_id', projectId).order('id').range(a, b)),
      memoryPart(),
    ]);
    const category = new Map(categories.map((c) => [c.id, c]));
    return {
      bible,
      lookBoards,
      elements: elements.flatMap((e) => { const c = category.get(e.category_id); return c ? [{ name: e.name, category_key: c.key, category_label: c.label }] : []; }),
      candidates,
      memory,
      failed: [...new Set(failed)],
    };
  }

  async function getReadingMemory(userId: string, format: string = 'screenplay'): Promise<{ kind: string; name: string; metadata: Record<string, unknown>; count: number }[]> {
    const { data, error } = await (db as any).rpc('reading_memory_for_user', { p_user_id: userId, p_format: format });
    if (error) fail(error, 'Could not load reading memory');
    return data ?? [];
  }

  /** One record per character per scene; the first save makes it. */
  async function saveSceneState(projectId: string, sceneId: string, characterId: string, patch: Partial<Pick<SceneState, 'look' | 'notes' | 'media_id'>>): Promise<SceneState> {
    const { data, error } = await db.from('scene_states')
      .upsert({ project_id: projectId, scene_id: sceneId, character_id: characterId, ...patch }, { onConflict: 'scene_id,character_id' })
      .select('*').single();
    if (error) fail(error, 'Could not save the look');
    return data;
  }

  /** The record for a character in a scene, made empty when there is none and left exactly as it is when there is (so a look written by someone else is never blanked). */
  async function ensureSceneState(projectId: string, sceneId: string, characterId: string): Promise<SceneState> {
    const made = await db.from('scene_states').upsert({ project_id: projectId, scene_id: sceneId, character_id: characterId }, { onConflict: 'scene_id,character_id', ignoreDuplicates: true });
    if (made.error) fail(made.error, 'Could not save the look');
    const { data, error } = await db.from('scene_states').select('*').eq('scene_id', sceneId).eq('character_id', characterId).single();
    if (error) fail(error, 'Could not save the look');
    return data;
  }

  /** The elements (wardrobe, make-up, props) each look is made of: one row per look and element. */
  async function listStateElements(projectId: string): Promise<Array<{ state_id: string; element_id: string }>> {
    const { data, error } = await db.from('scene_state_elements').select('state_id, element_id').eq('project_id', projectId);
    if (error) fail(error, 'Could not load the looks’ elements');
    return data;
  }

  async function setStateElement(projectId: string, stateId: string, elementId: string, on: boolean): Promise<void> {
    const { error } = on
      ? await db.from('scene_state_elements').upsert({ project_id: projectId, state_id: stateId, element_id: elementId }, { onConflict: 'state_id,element_id', ignoreDuplicates: true })
      : await db.from('scene_state_elements').delete().eq('state_id', stateId).eq('element_id', elementId);
    if (error) fail(error, on ? 'Could not add the element to the look' : 'Could not remove the element from the look');
  }

  /** Sets when in the story a scene happens. A person's change is confirmed (a later guess leaves it); a guess applied from the script is not. */
  async function setSceneStory(sceneId: string, story: { story_day: number | null; story_time: string | null }, confirmed: boolean): Promise<SceneRow> {
    const { data, error } = await db.from('scenes').update({ ...story, story_confirmed: confirmed }).eq('id', sceneId).select('*').single();
    if (error) fail(error, 'Could not save the story time');
    return data;
  }

  // ── Money ────────────────────────────────────────────────────────────────

  async function listBudgetLines(projectId: string): Promise<BudgetItem[]> {
    const { data, error } = await db.from('budget_items').select('*').eq('project_id', projectId).order('created_at');
    if (error) fail(error, 'Could not load the budget');
    return data;
  }

  /** Owner, leads and contributors only (RLS); others get an empty list. */
  async function listVendors(projectId: string): Promise<Vendor[]> {
    const { data, error } = await db.from('vendors').select('*').eq('project_id', projectId).order('name');
    if (error) fail(error, 'Could not load vendors');
    return data;
  }

  async function addVendor(projectId: string, fields: Pick<Vendor, 'name'> & Partial<Pick<Vendor, 'category' | 'contact' | 'notes'>>): Promise<Vendor> {
    const { data, error } = await db.from('vendors').insert({ project_id: projectId, ...fields, name: fields.name.trim() }).select('*').single();
    if (error) fail(error, error.code === '23505' ? 'There’s already a vendor with that name' : 'Could not add the vendor');
    return data;
  }

  async function listExpenses(projectId: string): Promise<Expense[]> {
    const { data, error } = await db.from('expenses').select('*').eq('project_id', projectId).order('spent_on', { ascending: false });
    if (error) fail(error, 'Could not load spend');
    return data;
  }

  async function addExpense(projectId: string, fields: ExpenseInput): Promise<Expense> {
    const { data, error } = await db.from('expenses').insert({ project_id: projectId, ...fields }).select('*').single();
    if (error) fail(error, 'Could not add the spend');
    return data;
  }

  async function updateExpense(id: string, patch: Partial<ExpenseInput>): Promise<Expense> {
    const { data, error } = await db.from('expenses').update(patch).eq('id', id).select('*').single();
    if (error) fail(error, 'Could not update the spend');
    return data;
  }

  async function deleteExpense(id: string): Promise<void> {
    const { error } = await db.from('expenses').delete().eq('id', id);
    if (error) fail(error, 'Could not remove the spend');
  }

  /** Your own hours, or everyone's for the owner and leads (RLS). */
  async function listTimesheets(projectId: string): Promise<Timesheet[]> {
    const { data, error } = await db.from('timesheets').select('*').eq('project_id', projectId).order('work_date', { ascending: false });
    if (error) fail(error, 'Could not load timesheets');
    return data;
  }

  /** Logs (or corrects) the caller's hours for a day. */
  async function logHours(projectId: string, workDate: string, hours: number, note?: string): Promise<Timesheet> {
    const { data, error } = await db.from('timesheets')
      .upsert({ project_id: projectId, work_date: workDate, hours, note: note?.trim() || null, status: 'submitted' }, { onConflict: 'project_id,user_id,work_date' })
      .select('*').single();
    if (error) fail(error, error.code === '42501' ? 'Approved hours can’t be changed — ask the owner' : 'Could not log the hours');
    return data;
  }

  /** Owner and leads: approve (with a rate) or reject. */
  async function decideTimesheet(id: string, status: 'approved' | 'rejected', rate?: number | null): Promise<Timesheet> {
    const { data, error } = await db.from('timesheets').update({ status, ...(rate !== undefined ? { rate } : {}) }).eq('id', id).select('*').single();
    if (error) fail(error, 'Could not update the timesheet');
    return data;
  }

  async function deleteTimesheet(id: string): Promise<void> {
    const { error } = await db.from('timesheets').delete().eq('id', id);
    if (error) fail(error, 'Could not remove the timesheet');
  }

  // ── Paperwork ────────────────────────────────────────────────────────────

  // ── Transcripts and the paper edit ──────────────────────────────────────

  /** Every line of every transcript in the project (the paper edit spans them). */
  async function listTranscriptLines(projectId: string): Promise<TranscriptLine[]> {
    const { data, error } = await db.from('transcript_lines').select('*').eq('project_id', projectId).order('media_id').order('position');
    if (error) fail(error, 'Could not load transcripts');
    return data;
  }

  /** Adds lines to the end of a recording's transcript, in order. */
  async function addTranscriptLines(media: Pick<Media, 'id' | 'project_id'>, userId: string, lines: TranscriptLineDraft[], after: number): Promise<TranscriptLine[]> {
    if (!lines.length) return [];
    const rows = lines.map((l, i) => ({
      project_id: media.project_id, media_id: media.id, position: after + 1 + i, created_by: userId,
      start_ms: l.start_ms, end_ms: l.end_ms, speaker: l.speaker?.trim() || null, text: l.text.trim(),
    }));
    const out: TranscriptLine[] = [];
    for (let i = 0; i < rows.length; i += 500) {
      const { data, error } = await db.from('transcript_lines').insert(rows.slice(i, i + 500)).select('*');
      if (error) fail(error, 'Could not add the transcript');
      out.push(...data);
    }
    return out;
  }

  async function updateTranscriptLine(id: string, patch: TranscriptPatch): Promise<TranscriptLine> {
    const { data, error } = await db.from('transcript_lines').update(patch).eq('id', id).select('*').single();
    if (error) fail(error, 'Could not save the line');
    return data;
  }

  async function deleteTranscriptLines(ids: string[]): Promise<void> {
    if (!ids.length) return;
    const { error } = await db.from('transcript_lines').delete().in('id', ids);
    if (error) fail(error, 'Could not remove the lines');
  }

  /** The paper edit, in order: these lines, and no others, are the selects. */
  async function setPaperEdit(projectId: string, lineIds: string[]): Promise<void> {
    const { error } = await db.rpc('set_paper_edit', { p_project: projectId, p_line_ids: lineIds });
    if (error) fail(error, 'Could not save the paper edit');
  }

  /** All of it for those who shape the project; your own for anyone else (RLS). */
  async function listDocuments(projectId: string): Promise<ProjectDocument[]> {
    const { data, error } = await db.from('project_documents').select('*').eq('project_id', projectId).order('created_at');
    if (error) fail(error, 'Could not load paperwork');
    return data;
  }

  async function addDocument(projectId: string, fields: DocumentFields & Pick<ProjectDocument, 'kind' | 'title'>): Promise<ProjectDocument> {
    const { data, error } = await db.from('project_documents').insert({ project_id: projectId, ...fields }).select('*').single();
    if (error) fail(error, 'Could not add the document');
    void logActivity('added production paperwork', 'project_document', data.id, { project_id: projectId, audience: 'shapers' });
    return data;
  }

  async function updateDocument(id: string, patch: DocumentFields): Promise<ProjectDocument> {
    const { data, error } = await db.from('project_documents').update(patch).eq('id', id).select('*').single();
    if (error) fail(error, 'Could not update the document');
    void logActivity('updated production paperwork', 'project_document', data.id, { project_id: data.project_id, audience: 'shapers' });
    return data;
  }

  /** How many signing requests point at a document (a delete detaches them, and a member cannot re-point them). Unknown counts as some. */
  async function countDocumentSigning(documentId: string): Promise<number> {
    const { count, error } = await db.from('signing_requests').select('id', { count: 'exact', head: true }).eq('document_id', documentId);
    return error ? 1 : count ?? 0;
  }

  async function deleteDocument(doc: Pick<ProjectDocument, 'id' | 'project_id' | 'storage_path'>, opts: { keepFile?: boolean } = {}): Promise<void> {
    const { error } = await db.from('project_documents').delete().eq('id', doc.id);
    if (error) fail(error, 'Could not remove the document');
    void logActivity('removed production paperwork', 'project_document', doc.id, { project_id: doc.project_id, audience: 'shapers' });
    if (doc.storage_path && !opts.keepFile) await db.storage.from(PAPERS_BUCKET).remove([doc.storage_path]);
  }

  /** Attaches (or replaces) the document's file: a PDF or a photo of it. */
  async function attachDocumentFile(doc: Pick<ProjectDocument, 'id' | 'project_id' | 'storage_path'>, file: Blob & { name: string }): Promise<ProjectDocument> {
    const ok = file.type === 'application/pdf' || file.type.startsWith('image/');
    if (!ok) throw new StudioError(`${file.name}: attach a PDF or an image.`);
    if (file.size > 20 * 1024 * 1024) throw new StudioError(`${file.name}: files up to 20 MB.`);
    const path = `${doc.project_id}/${doc.id}/${crypto.randomUUID().slice(0, 8)}-${safeFileName(file.name)}`;
    const tracker = beginUpload(file.name, file.size);
    let up: { error: { message: string } | null };
    try {
      up = await uploadWithProgress(db.storage.from(PAPERS_BUCKET), path, file, { contentType: file.type, upsert: false }, tracker.progress, (abort) => tracker.setCancel(abort));
    } finally {
      tracker.end();
    }
    if (up!.error) throw new StudioError(`Upload failed: ${up!.error.message}`);
    const { data, error } = await db.from('project_documents')
      .update({ storage_path: path, file_name: file.name.slice(0, 200), mime_type: file.type, size_bytes: file.size })
      .eq('id', doc.id).select('*').single();
    if (error) {
      await db.storage.from(PAPERS_BUCKET).remove([path]);
      fail(error, 'Could not save the file');
    }
    if (doc.storage_path) await db.storage.from(PAPERS_BUCKET).remove([doc.storage_path]);
    void logActivity('attached a file to production paperwork', 'project_document', data.id, { project_id: doc.project_id, audience: 'shapers' });
    return data;
  }

  /** A short-lived link to open a document's file. */
  async function documentUrl(path: string): Promise<string> {
    const { data, error } = await db.storage.from(PAPERS_BUCKET).createSignedUrl(path, 300);
    if (error || !data) throw new StudioError('Could not open the file');
    return data.signedUrl;
  }

  // ── Post-production ──────────────────────────────────────────────────────

  async function listCuts(projectId: string): Promise<PostCut[]> {
    const { data, error } = await db.from('post_cuts').select('*').eq('project_id', projectId);
    if (error) fail(error, 'Could not load cuts');
    return data;
  }

  async function addCut(projectId: string, title: string, source: { url: string } | { media_id: string },
    named: { kind?: string; parent_cut_id?: string | null; deliverable_key?: string | null } = {}): Promise<PostCut> {
    const { data, error } = await db.from('post_cuts').insert({ project_id: projectId, title, ...source, ...named }).select('*').single();
    if (error) fail(error, 'Could not add the cut');
    return data;
  }

  /** Name a cut: its kind, the cut it came from, the deliverable it satisfies (Run D D6). A locked cut refuses, in the database. */
  async function updateCut(id: string, patch: { kind?: string; parent_cut_id?: string | null; deliverable_key?: string | null }): Promise<PostCut> {
    const { data, error } = await db.from('post_cuts').update(patch).eq('id', id).select('*').single();
    if (error) fail(error, 'Could not name the cut');
    return data;
  }

  /** Lock a cut (it freezes: no edits, no delete, no new notes) or unlock it. Only the project owner can; the database says so. */
  async function setCutLocked(id: string, locked: boolean): Promise<PostCut> {
    const { data, error } = await db.from('post_cuts').update({ locked_at: locked ? new Date().toISOString() : null }).eq('id', id).select('*').single();
    if (error) fail(error, locked ? 'Could not lock the cut' : 'Could not unlock the cut');
    return data;
  }

  async function deleteCut(id: string): Promise<void> {
    const { error } = await db.from('post_cuts').delete().eq('id', id);
    if (error) fail(error, 'Could not delete the cut');
  }

  async function listPostNotes(projectId: string): Promise<PostNote[]> {
    const { data, error } = await db.from('post_notes').select('*').eq('project_id', projectId);
    if (error) fail(error, 'Could not load notes');
    return data;
  }

  async function addPostNote(note: Pick<PostNote, 'project_id' | 'cut_id' | 'at_seconds' | 'department' | 'body'> & { scene_id?: string | null; line_offset?: number | null; line_text?: string | null }): Promise<PostNote> {
    const { data, error } = await db.from('post_notes').insert(note).select('*').single();
    if (error) fail(error, 'Could not add the note');
    return data;
  }

  /** A project's cut notes pinned to script lines, with their cut's name (the editor's margin). */
  async function listLineCutNotes(projectId: string): Promise<LineCutNote[]> {
    const { data, error } = await db.from('post_notes')
      .select('*, cut:post_cuts!post_notes_cut_fkey(title)')
      .eq('project_id', projectId).not('line_offset', 'is', null)
      .order('at_seconds');
    if (error) fail(error, 'Could not load cut notes');
    return data.map(({ cut, ...n }) => ({ ...n, cut_title: cut?.title ?? 'Cut' }));
  }

  /** Resolve (as the caller) or reopen a note. */
  async function setPostNoteResolved(id: string, userId: string, resolved: boolean): Promise<PostNote> {
    const patch = resolved ? { resolved_at: new Date().toISOString(), resolved_by: userId } : { resolved_at: null, resolved_by: null };
    const { data, error } = await db.from('post_notes').update(patch).eq('id', id).select('*').maybeSingle();
    if (error) fail(error, 'Could not update the note');
    if (!data) throw new StudioError('That note no longer exists.');
    return data;
  }

  async function deletePostNote(id: string): Promise<void> {
    const { error } = await db.from('post_notes').delete().eq('id', id);
    if (error) fail(error, 'Could not delete the note');
  }

  // ── On set ──────────────────────────────────────────────────────────────

  async function listSetLog(projectId: string): Promise<SetLogRow[]> {
    const { data, error } = await db.from('set_log').select('*').eq('project_id', projectId).order('at');
    if (error) fail(error, 'Could not load the set log');
    return data;
  }

  /**
   * Just what the island needs of a shoot day's clock: the day's call sheet (when it is dated, its planned wrap) and the
   * crew-call, rolling, lunch, back-in and wrap stamps on it. Narrow on purpose: the island reads it on every page on a
   * shoot day, so it must not pull the whole project's set log (notes, continuity, media).
   */
  async function getDayClock(projectId: string, dayNumber: number): Promise<{ sheet: { id: string; shoot_date: string | null; estimated_wrap: string | null } | null; rows: Array<{ kind: string; at: string }> }> {
    const sheetRes = await db.from('call_sheets').select('id, shoot_date, estimated_wrap').eq('project_id', projectId).eq('shoot_day', dayNumber).maybeSingle();
    if (sheetRes.error) fail(sheetRes.error, 'Could not read the day');
    const sheet = sheetRes.data;
    if (!sheet) return { sheet: null, rows: [] };
    const logRes = await db.from('set_log').select('kind, at').eq('call_sheet_id', sheet.id).in('kind', ['call', 'rolling', 'lunch', 'back', 'wrap']);
    if (logRes.error) fail(logRes.error, 'Could not read the day clock');
    return { sheet, rows: logRes.data };
  }

  async function addSetLog(entry: SetLogEntry): Promise<SetLogRow> {
    const { data, error } = await db.from('set_log').insert(entry).select('*').single();
    if (error) fail(error, 'Could not log that');
    return data;
  }

  /** Correct a stamp's time or an entry's words (author or owner). */
  async function updateSetLog(id: string, patch: Partial<Pick<SetLogRow, 'at' | 'body' | 'take'>>): Promise<SetLogRow> {
    const { data, error } = await db.from('set_log').update(patch).eq('id', id).select('*').maybeSingle();
    if (error) fail(error, 'Could not save the change');
    if (!data) throw new StudioError('Only whoever logged it (or the project owner) can change it.');
    return data;
  }

  async function deleteSetLog(id: string): Promise<void> {
    const { error } = await db.from('set_log').delete().eq('id', id);
    if (error) fail(error, 'Could not remove it');
  }

  async function listPostItems(projectId: string): Promise<PostItem[]> {
    const { data, error } = await db.from('post_items').select('*').eq('project_id', projectId);
    if (error) fail(error, 'Could not load the post pipeline');
    return data;
  }

  /** Whether this project has ever had a finishing path (then only the owner sets it up again). */
  async function hasHadPostPath(projectId: string): Promise<boolean> {
    const { data, error } = await db.from('post_paths').select('project_id').eq('project_id', projectId).maybeSingle();
    if (error) fail(error, 'Could not read the finishing path');
    return !!data;
  }

  async function addPostItems(projectId: string, items: Array<Pick<PostItem, 'kind' | 'title'> & Partial<Pick<PostItem, 'department' | 'position' | 'step_key'>>>): Promise<PostItem[]> {
    const { data, error } = await db.from('post_items').insert(items.map((i) => ({ project_id: projectId, ...i }))).select('*');
    if (error) fail(error, 'Could not add to the pipeline');
    return data;
  }

  /** A step of the finishing path that is not finished yet is refused by the database; the refusal says, in words, what stands. */
  async function updatePostItem(id: string, patch: Partial<Pick<PostItem, 'status' | 'due_date' | 'assigned_to' | 'title' | 'notes' | 'asset_media_id' | 'asset_url'>>, ctx: { format?: string | null } = {}): Promise<PostItem> {
    const { data, error } = await db.from('post_items').update(patch).eq('id', id).select('*').maybeSingle();
    if (error) {
      const refused = refusalText(error, ctx);
      if (refused) throw new StudioError(refused, error.code);
      fail(error, 'Could not save');
    }
    if (!data) throw new StudioError('That item no longer exists.');
    return data;
  }

  async function deletePostItem(id: string): Promise<void> {
    const { data, error } = await db.from('post_items').delete().eq('id', id).select('id');
    if (error) fail(error, 'Could not delete');
    if (data?.length) return;
    // Nothing removed and no error: either it is already gone, or the database kept it (a path step is the owner's to remove).
    const { data: kept, error: readError } = await db.from('post_items').select('step_key').eq('id', id).maybeSingle();
    if (readError) fail(readError, 'Could not delete');
    if (kept) throw new StudioError(kept.step_key ? 'Only the project owner can remove a step of the finishing path.' : 'Could not delete');
  }

  // ── Links ────────────────────────────────────────────────────────────────

  async function listSceneMedia(projectId: string): Promise<SceneMedia[]> {
    const { data, error } = await db.from('scene_media').select('*').eq('project_id', projectId).order('position').order('created_at');
    if (error) fail(error, 'Could not load scene references');
    return data;
  }

  async function linkMedia(projectId: string, userId: string, sceneId: string, mediaId: string): Promise<SceneMedia> {
    const { data: last } = await db.from('scene_media').select('position').eq('scene_id', sceneId).order('position', { ascending: false }).limit(1);
    const position = (last?.[0]?.position ?? -1) + 1;
    const { data, error } = await db
      .from('scene_media')
      .upsert({ project_id: projectId, scene_id: sceneId, media_id: mediaId, position, created_by: userId }, { onConflict: 'scene_id,media_id', ignoreDuplicates: true })
      .select('*');
    if (error) fail(error, 'Could not link to the scene');
    if (data[0]) return data[0];
    const { data: existing, error: readError } = await db.from('scene_media').select('*').eq('scene_id', sceneId).eq('media_id', mediaId).single();
    if (readError) fail(readError, 'Could not link to the scene');
    return existing;
  }

  async function unlinkMedia(sceneId: string, mediaId: string): Promise<void> {
    const { error } = await db.from('scene_media').delete().eq('scene_id', sceneId).eq('media_id', mediaId);
    if (error) fail(error, 'Could not unlink');
  }

  async function listCharacterMedia(projectId: string): Promise<CharacterMedia[]> {
    const { data, error } = await db.from('character_media').select('*').eq('project_id', projectId).order('position').order('created_at');
    if (error) fail(error, 'Could not load character looks');
    return data;
  }

  /** `position` is for putting a look back where it was (Undo); a new look takes the default and sorts first by its time. */
  async function linkCharacterMedia(projectId: string, userId: string, characterId: string, mediaId: string, position?: number): Promise<void> {
    const { error } = await db
      .from('character_media')
      .upsert({ project_id: projectId, character_id: characterId, media_id: mediaId, created_by: userId, ...(position === undefined ? {} : { position }) }, { onConflict: 'character_id,media_id', ignoreDuplicates: true });
    if (error) fail(error, 'Could not link the look');
  }

  async function unlinkCharacterMedia(characterId: string, mediaId: string): Promise<void> {
    const { error } = await db.from('character_media').delete().eq('character_id', characterId).eq('media_id', mediaId);
    if (error) fail(error, 'Could not unlink the look');
  }

  // ── Share link ───────────────────────────────────────────────────────────

  /** The published lookbook for a share token, or null if it doesn't resolve. */
  async function getLookbook(token: string): Promise<Lookbook | null> {
    const { data, error } = await db.rpc('get_shared_lookbook', { p_token: token });
    if (error) fail(error, 'Could not load the shared project');
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    return data as unknown as Lookbook;
  }

  return {
    listMoodBoards, listMoodBoardItems, createMoodBoard, renameMoodBoard, deleteMoodBoard, setBoardAccess, listMoodBoardPins, addBoardPin, updateBoardPin, removeBoardPin, getBoardShare, shareBoard, closeBoardShare, setBoardShareExpiry, newBoardLink, getSharedBoard, addBoardMedia, addBoardNote, updateBoardItem, removeBoardItem,
    listMedia, addLink, addNote, addPins, uploadFile, updateMedia, deleteMedia, signedUrls,
    listScenes, listProjectScenes, syncScriptScenes, updateScene, updateSceneIf,
    listShots, addShot, updateShot, deleteShot, restoreShot, shotLogIds, reorderShots, listShotNotes,
    listCallSheets, saveCallSheet, listCalls, saveCall, restoreCall, revertCall, removeCallIf, revertSheetField, issueCallSheet, ackCallSheet, listCallSheetAcks, getCallSheetView, listMyCalls, listShootDays, setShootDayDate, moveShootDay, listReadingCorrections, setReadingCorrection, removeReadingCorrection, listLineOverrides, listSuitePriorRows, setLineOverride, removeLineOverride, getReadingMemory, listCharacters, listSceneCharacters, listSceneStates, listStateElements, setStateElement, ensureSceneState, saveSceneState, setSceneStory, listLocations, saveLocation, renameLocation, deleteLocation, listBudgetLines, listVendors, addVendor, listExpenses, addExpense, updateExpense, deleteExpense, listTimesheets, logHours, decideTimesheet, deleteTimesheet, listDocuments, addDocument, updateDocument, deleteDocument, countDocumentSigning, listTranscriptLines, addTranscriptLines, updateTranscriptLine, deleteTranscriptLines, setPaperEdit, attachDocumentFile, documentUrl,
    listSetLog, getDayClock, addSetLog, updateSetLog, deleteSetLog,
    listCuts, addCut, updateCut, setCutLocked, deleteCut, listPostNotes, addPostNote, listLineCutNotes, setPostNoteResolved, deletePostNote,
    listPostItems, hasHadPostPath, addPostItems, updatePostItem, deletePostItem,
    listSceneMedia, linkMedia, unlinkMedia,
    listCharacterMedia, linkCharacterMedia, unlinkCharacterMedia,
    getLookbook,
  };
}

/** A scene's cast for the call sheet: the linked characters in name order (as the Studio reads it: `lib/film/cast.ts`). */
export function sceneCast(links: Array<{ characters: { name: string } | null }> | null | undefined): string[] {
  const linked = (links ?? []).map((l) => l.characters?.name?.trim().toUpperCase()).filter((n): n is string => !!n);
  return Array.from(new Set(linked)).sort((a, b) => a.localeCompare(b));
}

export type StudioApi = ReturnType<typeof createStudioApi>;
