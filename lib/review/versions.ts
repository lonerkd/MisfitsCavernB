// Versions and the guest review link (supabase/migrations/20261030000000_versions_and_reviews.sql;
// any thing and any board since 20261219170000_versions_of_anything.sql).
// A version is a numbered snapshot the database takes, of a script, of any thing
// the project keeps (a track, a scene, a character, a cut in the Library…) or of a
// board; it is sent for review through a link a client opens without an account. RLS
// decides who proposes (anyone on the project), sends and confirms (people who
// shape it) and reads the link tokens (the same people).

import { supabase } from '@/lib/supabase/client';
import type { ReviewLayer } from './audiences';
import type { Database } from '@/lib/supabase/database.types';

/** What a version is a version of: exactly one, as the database checks. */
export type VersionSubject = { kind: 'script'; id: string } | { kind: 'thing'; id: string } | { kind: 'board'; id: string };

export type VersionRow = {
  id: string;
  project_id: string;
  script_id: string | null;
  entity_id: string | null;
  board_id: string | null;
  number: number;
  label: string;
  status: 'draft' | 'sent';
  sent_at: string | null;
  guest_decision: 'approved' | 'changes_requested' | null;
  guest_decided_at: string | null;
  guest_name: string | null;
  confirmed_at: string | null;
  created_at: string;
  /** The structure the database kept for a thing or a board (null for a script, whose text is `snapshot`). */
  snapshot_data: unknown;
  snapshot: string;
};
export type ReviewLinkRow = {
  id: string; project_id: string; token: string; label: string; version_ids: string[]; layer: ReviewLayer;
  expires_at: string | null; revoked_at: string | null; created_at: string;
};
export type ReviewCommentRow = { id: string; version_id: string; author_id: string | null; guest_name: string | null; body: string; created_at: string };

const VERSION_COLUMNS = 'id, project_id, script_id, entity_id, board_id, number, label, status, sent_at, guest_decision, guest_decided_at, guest_name, confirmed_at, created_at, snapshot, snapshot_data';

/** What a version row is a version of. */
export function subjectOf(v: Pick<VersionRow, 'script_id' | 'entity_id' | 'board_id'>): VersionSubject {
  if (v.script_id) return { kind: 'script', id: v.script_id };
  if (v.board_id) return { kind: 'board', id: v.board_id };
  return { kind: 'thing', id: v.entity_id ?? '' };
}
/** One key per subject, so versions of the same thing group and compare. */
export const subjectKey = (v: Pick<VersionRow, 'script_id' | 'entity_id' | 'board_id'>): string => {
  const s = subjectOf(v);
  return `${s.kind}:${s.id}`;
};

export type VersionState = 'draft' | 'with-client' | 'approved' | 'changes-requested' | 'confirmed';

/** Where a version stands, in the words the team uses. */
export function versionState(v: Pick<VersionRow, 'status' | 'guest_decision' | 'confirmed_at'>): VersionState {
  if (v.status === 'draft') return 'draft';
  if (v.confirmed_at) return 'confirmed';
  if (v.guest_decision === 'approved') return 'approved';
  if (v.guest_decision === 'changes_requested') return 'changes-requested';
  return 'with-client';
}
export const STATE_LABEL: Record<VersionState, string> = {
  draft: 'Draft', 'with-client': 'With the client', approved: 'Client approved', 'changes-requested': 'Changes requested', confirmed: 'Confirmed by the team',
};

/** The address a client opens. */
export const reviewUrl = (origin: string, token: string) => `${origin.replace(/\/$/, '')}/review/${token}`;

/** A link a client can still use. */
/**
 * Why a phase that needs the client's approval cannot be left yet, or null when
 * it can, for one pack's work (pass that pack's versions). Mirrors
 * internal.approval_pending_for: at least one version has been sent,
 * and for every script that has been sent, its latest sent version is approved
 * by the client and confirmed by the team.
 */
export function approvalBlocker(
  versions: Array<Pick<VersionRow, 'script_id' | 'number' | 'status' | 'guest_decision' | 'confirmed_at'> & { entity_id?: string | null }>,
  /** The things (entity ids) whose kind the pack declares: a version of one of them is gated like a script's. */
  thingIds: ReadonlySet<string> = new Set(),
): string | null {
  const latest = new Map<string, (typeof versions)[number]>();
  for (const v of versions) {
    // The gates read scripts, the things of a pack's declared kinds (`project_formats.kinds`) and a deliverable's copy: a version of a board, or of a thing of another kind, neither passes nor blocks one.
    const subject = v.script_id ?? (v.entity_id && thingIds.has(v.entity_id) ? v.entity_id : null);
    if (v.status !== 'sent' || !subject) continue;
    const have = latest.get(subject);
    if (!have || v.number > have.number) latest.set(subject, v);
  }
  if (latest.size === 0) return 'Nothing has been sent to the client yet. Send a version for review first.';
  const waiting = [...latest.values()].filter((v) => v.guest_decision !== 'approved' || !v.confirmed_at);
  if (waiting.length === 0) return null;
  const unapproved = waiting.filter((v) => v.guest_decision !== 'approved').length;
  if (unapproved > 0) return `The client has not approved ${unapproved === 1 ? 'a piece' : `${unapproved} pieces`} yet.`;
  return `${waiting.length === 1 ? 'An approval is' : `${waiting.length} approvals are`} waiting for the team to confirm it in Share › Review.`;
}

/** The ids of the things whose kind one of the formats declares (`project_formats.kinds`), as the database's gate reads them. */
export function gatedThingIds(entities: ReadonlyArray<{ id: string; kind: string }>, declaredKinds: Iterable<string>): Set<string> {
  const kinds = new Set(declaredKinds);
  return new Set(entities.filter((e) => kinds.has(e.kind)).map((e) => e.id));
}

export function linkLive(l: Pick<ReviewLinkRow, 'revoked_at' | 'expires_at'>, now = Date.now()): boolean {
  return l.revoked_at === null && (l.expires_at === null || Date.parse(l.expires_at) > now);
}

export async function listVersions(projectId: string): Promise<VersionRow[]> {
  const { data, error } = await supabase.from('item_versions').select(VERSION_COLUMNS).eq('project_id', projectId).order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as VersionRow[];
}
export async function listLinks(projectId: string): Promise<ReviewLinkRow[]> {
  const { data, error } = await supabase.from('review_links').select('id, project_id, token, label, version_ids, layer, expires_at, revoked_at, created_at').eq('project_id', projectId).order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as ReviewLinkRow[];
}
export async function listComments(versionIds: string[]): Promise<ReviewCommentRow[]> {
  if (!versionIds.length) return [];
  const { data, error } = await supabase.from('review_comments').select('id, version_id, author_id, guest_name, body, created_at').in('version_id', versionIds).order('created_at');
  if (error) throw new Error(error.message);
  return (data ?? []) as ReviewCommentRow[];
}

/** The insert for a version of this subject: the database takes the number and the snapshot. */
export function versionInsert(projectId: string, subject: string | VersionSubject, label: string): Database['public']['Tables']['item_versions']['Insert'] {
  const s: VersionSubject = typeof subject === 'string' ? { kind: 'script', id: subject } : subject;
  const base = { project_id: projectId, label: label.trim().slice(0, 120) };
  if (s.kind === 'script') return { ...base, script_id: s.id };
  if (s.kind === 'board') return { ...base, board_id: s.id };
  return { ...base, entity_id: s.id };
}
/** Save the script, thing or board as it is now as its next version. Returns an error message, or null. */
export async function saveVersion(projectId: string, subject: string | VersionSubject, label: string): Promise<string | null> {
  const { error } = await supabase.from('item_versions').insert(versionInsert(projectId, subject, label));
  return error ? error.message : null;
}
/** Send a draft (it can't be changed afterwards). Returns an error message, or null. */
export async function sendVersion(id: string): Promise<string | null> {
  const { error } = await supabase.from('item_versions').update({ status: 'sent' }).eq('id', id);
  return error ? error.message : null;
}
/** Send every existing draft for the selected deliverables and make one client link. */
export async function sendDraftsForReview(projectId: string, scriptIds: string[], label: string): Promise<{ link: ReviewLinkRow } | { error: string }> {
  if (!scriptIds.length) return { error: 'There are no deliverables to send.' };
  const { data: drafts, error } = await supabase.from('item_versions')
    .select(VERSION_COLUMNS).eq('project_id', projectId).eq('status', 'draft').in('script_id', scriptIds);
  if (error) return { error: error.message };
  if (!drafts?.length) return { error: 'Save a draft version for each piece before sending.' };
  if (drafts.length > 50) return { error: 'A review link can include at most 50 versions.' };

  for (const version of drafts) {
    const sendError = await sendVersion(version.id);
    if (sendError) return { error: `Some drafts may already have been sent. ${sendError}` };
  }
  return createLink(projectId, drafts.map((version) => version.id), label);
}
export async function deleteDraft(id: string): Promise<string | null> {
  // Ask for the row back: a delete the policy filters out is zero rows without an error, and must not read as done.
  const { data, error } = await supabase.from('item_versions').delete().eq('id', id).select('id');
  if (error) return error.message;
  return data && data.length ? null : 'Only someone who shapes the project can delete a draft, and only a draft can be deleted.';
}
/** Puts a draft the database kept back as it was (same number and snapshot, and its team comments). Returns an error message, or null; `code` tells a refusal that will not pass from one that may. */
export async function restoreDraft(id: string): Promise<{ error: string; code?: string } | null> {
  const { error } = await supabase.rpc('restore_draft_version', { p_version: id });
  return error ? { error: error.message, code: error.code } : null;
}
/** The team's confirmation of what the client decided. Returns an error message, or null. */
export async function confirmVersion(id: string): Promise<string | null> {
  const { error } = await supabase.from('item_versions').update({ confirmed_at: new Date().toISOString() }).eq('id', id);
  return error ? error.message : null;
}
export async function addTeamComment(versionId: string, body: string): Promise<string | null> {
  const text = body.trim();
  if (!text) return 'Write the comment first.';
  if (text.length > 2000) return 'Keep a comment under 2,000 characters.';
  const { error } = await supabase.from('review_comments').insert({ version_id: versionId, body: text });
  return error ? error.message : null;
}

/** A link a client can open, for these sent versions. Returns the link, or an error message. */
export async function createLink(projectId: string, versionIds: string[], label: string, layer: ReviewLayer = 'guest'): Promise<{ link: ReviewLinkRow } | { error: string }> {
  const { data, error } = await supabase.from('review_links')
    .insert({ project_id: projectId, version_ids: versionIds, label: label.trim().slice(0, 120), layer })
    .select('id, project_id, token, label, version_ids, layer, expires_at, revoked_at, created_at').single();
  if (error) return { error: error.message };
  return { link: data as ReviewLinkRow };
}
/** Revoke: the link stops working at once. Returns an error message, or null. */
export async function revokeLink(id: string): Promise<string | null> {
  const { error } = await supabase.from('review_links').update({ revoked_at: new Date().toISOString() }).eq('id', id);
  return error ? error.message : null;
}

// ── The guest's side (no account): the RPCs are the only door ────────────────

export type GuestComment = { name: string; from_team: boolean; body: string; at: string };
export type GuestVersion = {
  id: string; number: number; label: string;
  /** What it is a version of, and which one (to group and compare versions of the same thing on one link). Older links' rows read as scripts. */
  subject?: 'script' | 'thing' | 'board'; subject_id?: string;
  /** The title of the script, or the label the thing or board had when the version was taken. */
  script_title: string; script_format: string | null; snapshot: string; snapshot_data?: unknown; sent_at: string | null;
  decision: 'approved' | 'changes_requested' | null; decided_at: string | null; decided_by: string | null; comments: GuestComment[];
};
export type GuestReview = { layer: ReviewLayer; label: string; versions: GuestVersion[] };

export async function guestComment(token: string, versionId: string, name: string, body: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('add_review_comment', { p_token: token, p_version: versionId, p_name: name, p_body: body });
  return !error && data === true;
}
export async function guestDecide(token: string, versionId: string, decision: 'approved' | 'changes_requested', name: string, note: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('decide_review', { p_token: token, p_version: versionId, p_decision: decision, p_name: name, p_note: note });
  return !error && data === true;
}

/** The text a version was sent with: the database's snapshot, which never changes after it is taken. */
export async function getVersionSnapshot(id: string): Promise<string> {
  const { data, error } = await supabase.from('item_versions').select('snapshot').eq('id', id).single();
  if (error) throw new Error(error.message);
  return (data as { snapshot: string } | null)?.snapshot ?? '';
}
