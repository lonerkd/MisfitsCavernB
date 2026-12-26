// POST /api/v1/projects/{pid}/intake/{id}/unfurl (build pack slices 4 to 6, slice 6): a kept link's title, site and picture, fetched
// once on the server through the guarded fetcher and stored in the row's `meta`. Never fetched twice: a done or failed unfurl is
// answered from the row. Metered as one call and one write. Runs as the person (RLS shows only their own intake rows); writes nothing to the event log (intake is L0).
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import type { LinkResult } from '@/lib/integrations/link-details';
import { unfurled, unfurlMeta, type UnfurlMeta } from '@/lib/intake/meta';
import { ApiError, fromPostgres } from '../errors';
import { take } from '../meter';
import type { Principal } from '../principal';
import { parseId } from '../schemas';
import { requireScope } from '../scopes';

type Client = SupabaseClient<Database>;

export const UNFURL_BUDGET_MS = 8000;

export interface UnfurlDeps {
  linkDetails: (url: string) => Promise<LinkResult>;
  now?: () => Date;
  budgetMs?: number;
}

export interface UnfurlResult { meta: UnfurlMeta; cached: boolean }

const withBudget = <T,>(p: Promise<T>, ms: number, fallback: T): Promise<T> =>
  Promise.race([p.catch(() => fallback), new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);

export async function unfurlIntake(client: Client, principal: Principal, rawPid: string, rawId: string, body: unknown, deps: UnfurlDeps): Promise<UnfurlResult> {
  requireScope(principal, 'intake.unfurl');
  const pid = parseId(rawPid);
  const id = parseId(rawId);
  if (body != null && (typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length > 0)) {
    throw new ApiError('invalid', { reason: 'unknown_field', path: Object.keys(body as object)[0] ?? 'body' });
  }
  await take(client, pid, 'intake.unfurl');

  const read = await client.from('intake_items').select('id, project_id, key, raw, meta').eq('id', id).maybeSingle();
  if (read.error) throw fromPostgres(read.error);
  const row = read.data;
  if (!row || row.project_id !== pid) throw new ApiError('not_found');
  if (!row.key.startsWith('ik1:url:')) throw new ApiError('invalid', { reason: 'not_a_link' });
  if (unfurled(row.meta)) return { meta: row.meta as UnfurlMeta, cached: true };

  const found = await withBudget(deps.linkDetails(row.raw.trim()), deps.budgetMs ?? UNFURL_BUDGET_MS, { type: 'none' } as LinkResult);
  const meta = unfurlMeta(row.raw.trim(), found, (deps.now ?? (() => new Date()))());

  const write = await client.from('intake_items').update({ meta })
    .eq('id', id).filter('meta->>fetched_at', 'is', null).filter('meta->>failed_at', 'is', null)
    .select('meta');
  if (write.error) throw fromPostgres(write.error);
  if (write.data && write.data.length) return { meta, cached: false };

  // Another tab got there first, or the row went away between the read and the write.
  const again = await client.from('intake_items').select('meta').eq('id', id).maybeSingle();
  if (again.error) throw fromPostgres(again.error);
  if (!again.data) throw new ApiError('not_found');
  return { meta: again.data.meta as UnfurlMeta, cached: true };
}
