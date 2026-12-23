import { supabase } from './client';
import { listReports, type ReportRow } from './reports';
import { listClientErrors, type ClientErrorRow } from './client-errors';
import { listCases, type SupportCase } from '@/lib/hub/support';
import { listPosts, isPublished, type HubPost } from '@/lib/hub/posts';

/**
 * The admin home's queues (overhaul slice A0): what is waiting on the admin
 * today, counted from the same reads the queue screens themselves use, so
 * the home can never disagree with the screen it points at. Every count is
 * `null` when its source failed to load — the card shows a dash rather than
 * a confident zero.
 */
export interface AdminQueues {
  openReports: number | null;
  /** Age in whole days of the oldest open report, when there is one. */
  oldestReportDays: number | null;
  supportWaiting: number | null;
  errors24h: number | null;
  hubDrafts: number | null;
  signups7d: number | null;
}

interface QueueSources {
  reports: ReportRow[];
  cases: SupportCase[];
  errors: ClientErrorRow[];
  posts: HubPost[];
  userCreatedAts: string[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The counts, pure: the home's numbers derived from the queue screens' own rows. */
export function summarizeQueues(sources: QueueSources, now: number): AdminQueues {
  const open = sources.reports.filter((r) => r.status === 'open');
  const oldest = open.reduce<string | null>((acc, r) => (acc === null || r.created_at < acc ? r.created_at : acc), null);
  return {
    openReports: open.length,
    oldestReportDays: oldest === null ? null : Math.max(0, Math.floor((now - Date.parse(oldest)) / DAY_MS)),
    supportWaiting: sources.cases.filter((c) => c.status === 'open').length,
    errors24h: sources.errors.filter((e) => Date.parse(e.created_at) >= now - DAY_MS).length,
    hubDrafts: sources.posts.filter((p) => !isPublished(p, now)).length,
    signups7d: sources.userCreatedAts.filter((t) => Date.parse(t) >= now - 7 * DAY_MS).length,
  };
}

const FAILED: AdminQueues = { openReports: null, oldestReportDays: null, supportWaiting: null, errors24h: null, hubDrafts: null, signups7d: null };

/** Loads every queue; a source that fails nulls only its own counts. */
export async function getAdminQueues(now = Date.now()): Promise<AdminQueues> {
  const since24h = new Date(now - DAY_MS).toISOString();
  const [reports, cases, errors, posts, users] = await Promise.allSettled([
    listReports('all'),
    listCases(),
    listClientErrors(since24h),
    listPosts(),
    supabase.rpc('admin_list_users'),
  ]);
  if (reports.status !== 'fulfilled' && cases.status !== 'fulfilled' && errors.status !== 'fulfilled' && posts.status !== 'fulfilled' && users.status !== 'fulfilled') return FAILED;
  const queues = summarizeQueues({
    reports: reports.status === 'fulfilled' ? reports.value : [],
    cases: cases.status === 'fulfilled' ? cases.value : [],
    errors: errors.status === 'fulfilled' ? errors.value : [],
    posts: posts.status === 'fulfilled' ? posts.value : [],
    userCreatedAts: users.status === 'fulfilled' ? (users.value.data ?? []).map((u) => u.created_at) : [],
  }, now);
  // A failed source must not read as an empty queue.
  if (reports.status !== 'fulfilled') { queues.openReports = null; queues.oldestReportDays = null; }
  if (cases.status !== 'fulfilled') queues.supportWaiting = null;
  if (errors.status !== 'fulfilled') queues.errors24h = null;
  if (posts.status !== 'fulfilled') queues.hubDrafts = null;
  if (users.status !== 'fulfilled' || users.value.error) queues.signups7d = null;
  return queues;
}
