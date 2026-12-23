// Moderation reports (public.reports): anyone signed in reports a message, a job,
// a profile, a portfolio piece, a media item, or a shared mood board, project, script or review link. An admin reads the queue and
// settles each one. A report only records what someone said; it hides nothing
// by itself.

import { supabase } from './client';
import { isSuspendedError, SUSPENDED_NOTICE, type ModerationAction } from '@/lib/moderation/moderation';

export type ReportKind = 'message' | 'job' | 'profile' | 'portfolio' | 'media' | 'board' | 'project' | 'script' | 'review';

/** What each kind is called on screen. */
export const KIND_NOUN: Record<ReportKind, string> = { message: 'message', job: 'job', profile: 'profile', portfolio: 'portfolio piece', media: 'media item', board: 'shared mood board', project: 'shared project', script: 'shared script', review: 'review link' };

export type ReportStatus = 'open' | 'resolved' | 'dismissed';
export const REASON_MAX = 500;

export interface ReportRow {
  id: string;
  kind: ReportKind;
  target_id: string;
  reason: string;
  status: ReportStatus;
  outcome: string | null;
  created_at: string;
  resolved_at: string | null;
  reporter: { username: string } | null;
}

// The moderation functions of migration 20261121000600 are not in database.types.ts until `npm run db:types` is run
// against a database that has the migration; until then they are called through this narrow, untyped wrapper.
// Delete it (and call supabase.rpc directly) once the generated types carry them.
type RpcResult = Promise<{ data: unknown; error: { message: string } | null }>;
const rpc = (fn: string, args: Record<string, unknown>): RpcResult =>
  (supabase.rpc as unknown as (fn: string, args: Record<string, unknown>) => RpcResult).call(supabase, fn, args);

/** Who is signed in, from the stored session (for public pages, which load no session provider); null when nobody is or it cannot be read. */
export async function signedInUserId(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user.id ?? null;
  } catch {
    return null;
  }
}

/** The mood board behind a live share link, for a signed-in visitor (null when nobody is signed in or the link is closed). Throws on failure. */
export async function sharedBoardId(token: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('get_shared_board_id', { p_token: token });
  if (error) throw error;
  return data ?? null;
}

/** Whether this person can already read the board inside its project (its crew): reporting a link is for outsiders. Throws on failure. */
export async function canReadBoard(boardId: string): Promise<boolean> {
  const { data, error } = await supabase.from('mood_boards').select('id').eq('id', boardId).maybeSingle();
  if (error) throw error;
  return !!data;
}

/** The script behind a live share link, for a signed-in visitor who is not on its project (null otherwise). Throws on failure. */
export async function sharedScriptId(token: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('get_shared_script_id', { p_token: token });
  if (error) throw error;
  return data ?? null;
}

/** The live review link behind a token, for a signed-in visitor who is not on its project (null otherwise). Throws on failure. */
export async function reviewLinkId(token: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('get_review_link_id', { p_token: token });
  if (error) throw error;
  return data ?? null;
}

/** The person behind a username, matched as their page matches it (any case, an exact one first). Throws on failure. */
export async function personId(username: string): Promise<string | null> {
  const name = username.trim();
  const { data, error } = await supabase.from('profiles').select('id, username').ilike('username', name.replace(/[\\%_]/g, '\\$&')).limit(5);
  if (error) throw error;
  return (data.find((p) => p.username === name) ?? data[0])?.id ?? null;
}

/** Report something. Returns what to tell the person, or null on success; a repeat report is thanked, not refused. */
export async function reportItem(kind: ReportKind, targetId: string, reason: string): Promise<{ error: string | null; again: boolean }> {
  const text = reason.trim();
  if (!text) return { error: 'Say what is wrong, in a line.', again: false };
  if (text.length > REASON_MAX) return { error: `Keep it under ${REASON_MAX} characters.`, again: false };
  const { error } = await supabase.from('reports').insert({ kind, target_id: targetId, reason: text });
  if (!error) return { error: null, again: false };
  if (error.code === '23505') return { error: null, again: true }; // already reported by this person
  if (isSuspendedError(error)) return { error: SUSPENDED_NOTICE, again: false };
  return { error: 'Could not send the report. Try again.', again: false };
}

/** The queue, newest first (an admin sees every report; anyone else only their own). Throws on failure. */
export async function listReports(status: ReportStatus | 'all' = 'open'): Promise<ReportRow[]> {
  let q = supabase
    .from('reports')
    .select('id, kind, target_id, reason, status, outcome, created_at, resolved_at, reporter:profiles!reports_reporter_id_fkey(username)')
    .order('created_at', { ascending: false })
    .limit(200);
  if (status !== 'all') q = q.eq('status', status);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as ReportRow[];
}

/** Settle a report (admin). Returns an error message, or null. */
export async function settleReport(id: string, status: 'resolved' | 'dismissed', adminId: string): Promise<string | null> {
  const { error } = await supabase.from('reports').update({ status, resolved_by: adminId, resolved_at: new Date().toISOString() }).eq('id', id);
  return error ? error.message : null;
}

/** Where an admin can look at the thing reported; messages have no page of their own. */
export function targetHref(kind: ReportKind, targetId: string): string | null {
  if (kind === 'job') return `/jobs/${targetId}`;
  if (kind === 'profile') return `/crew/${targetId}`;
  return null;
}

/** Close a reported job (admin only; the database checks). Returns an error message, or null. */
export async function closeReportedJob(jobId: string): Promise<string | null> {
  const { error } = await supabase.rpc('admin_close_job', { p_job: jobId });
  return error ? error.message : null;
}

/** Lift a suspension (admin only; audit-logged; the person can sign in and write again). Returns an error message, or null. */
export async function reinstateUser(userId: string): Promise<string | null> {
  const { error } = await supabase.rpc('admin_set_suspended', { p_user: userId, p_suspended: false });
  return error ? error.message : null;
}

/** Act on a report: hide the thing, suspend its author (both need a reason), or dismiss it. Settles the report with the outcome. Returns an error message, or null. */
export async function moderateReport(reportId: string, action: ModerationAction, reason: string): Promise<string | null> {
  const { error } = await rpc('admin_moderate_report', { p_report: reportId, p_action: action, p_reason: reason || null });
  return error ? error.message : null;
}

/** Bring a hidden message, job or public-page takedown back (the report keeps its outcome). Returns an error message, or null. */
export async function restoreContent(kind: ReportKind, targetId: string): Promise<string | null> {
  const { error } = await rpc('admin_hide_content', { p_kind: kind, p_target: targetId, p_hidden: false });
  return error ? error.message : null;
}

export interface ReportTarget { author_id: string; author_name: string; hidden: boolean; suspended: boolean; suspended_reason: string | null }

/** Who wrote the reported thing, whether it is hidden, whether they are suspended (admins only). Throws a readable message. */
export async function getReportTarget(reportId: string): Promise<ReportTarget | null> {
  const { data, error } = await rpc('admin_report_target', { p_report: reportId });
  if (error) throw new Error(error.message);
  return ((data as ReportTarget[] | null)?.[0]) ?? null;
}

export interface ReportedItem { title: string; detail: string; share_token: string | null; external_url: string | null }

/** Where a reported piece, board or project opens while its link is live. */
export function sharedHref(kind: ReportKind, token: string): string | null {
  if (kind === 'portfolio') return `/p/${token}`;
  if (kind === 'board') return `/b/${token}`;
  if (kind === 'project') return `/shared/${token}`;
  if (kind === 'script') return `/s/${token}`;
  if (kind === 'review') return `/review/${token}`;
  return null;
}

/** What an admin reads of a reported portfolio piece, media item, or shared board, project, script or review link (admins only). Throws a readable message. */
export async function readReportedItem(reportId: string): Promise<ReportedItem | null> {
  const { data, error } = await supabase.rpc('admin_reported_item', { p_report: reportId });
  if (error) throw new Error(error.message);
  return (data?.[0] as ReportedItem | undefined) ?? null;
}

export interface ReportedMessage { content: string; sender_id: string; channel_uuid: string | null; created_at: string; hidden: boolean }

/** What an admin reads of a reported message (its words even if hidden; admins only). Throws a readable message. */
export async function readReportedMessage(reportId: string): Promise<ReportedMessage | null> {
  const { data, error } = await supabase.rpc('admin_reported_message', { p_report: reportId });
  if (error) throw new Error(error.message);
  return (data?.[0] as ReportedMessage | undefined) ?? null;
}
