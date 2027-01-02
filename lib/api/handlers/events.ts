// GET /api/v1/projects/{pid}/events (build pack slice 3, 3.1): the project event log for a shaper, in two modes.
// Feed (`after=<cursor>` or `after=start`): oldest first by (txid, id), replay-safe, `next` never null. Page (`before=<id>`
// or nothing): newest first by id, for the Changes page. Runs as the person (RLS); never the service role.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { decodeCursor, encodeCursor, before as cursorBefore, type FeedCursor } from '@/lib/changes/cursor';
import type { ApiEvent } from '@/lib/changes/projection';
import { visibleRows } from '@/lib/changes/visible';
import { ApiError, fromPostgres } from '../errors';
import { take } from '../meter';
import type { Principal } from '../principal';
import { EventsQuery, parseId, parseQuery } from '../schemas';
import { requireScope } from '../scopes';

type Client = SupabaseClient<Database>;
type Row = Database['public']['Functions']['project_changes']['Returns'][number];

export interface EventsResult { items: ApiEvent[]; next: string | null; held_back: boolean }

function shape(r: Row): ApiEvent {
  return {
    id: Number(r.id),
    at: r.at,
    actor: { user: r.actor_user ? { id: r.actor_user, name: r.actor_name ?? null } : null, agent: r.actor_agent ?? null },
    source: r.source,
    surface: r.surface ?? null,
    table: r.table_name,
    row_id: r.row_id,
    op: r.op as ApiEvent['op'],
    cols: r.cols ?? [],
    label: r.label ?? null,
    sandbox_id: r.sandbox_id ?? null,
  };
}

export async function listEvents(client: Client, principal: Principal, rawPid: string, params: URLSearchParams): Promise<EventsResult> {
  requireScope(principal, 'events.list');
  const pid = parseId(rawPid);
  const q = parseQuery(EventsQuery, params, { before: 'bad_cursor', limit: 'bad_limit', after: 'bad_cursor' });
  if (q.after !== undefined && q.before !== undefined) throw new ApiError('invalid', { reason: 'bad_cursor', path: 'after' });
  const feed = q.after !== undefined;
  const limit = q.limit === undefined ? (feed ? 200 : 50) : Number(q.limit);
  if (!Number.isInteger(limit) || limit < 1) throw new ApiError('invalid', { reason: 'bad_limit', path: 'limit' });
  const capped = Math.min(limit, 200);
  const cursor = feed ? decodeCursor(q.after!) : null;
  if (feed && cursor === null) throw new ApiError('invalid', { reason: 'bad_cursor', path: 'after' });
  await take(client, pid, 'events.list');

  const project = await client.from('projects').select('id').eq('id', pid).maybeSingle();
  if (project.error) throw fromPostgres(project.error);
  if (!project.data) throw new ApiError('not_found');

  const access = await client.rpc('project_event_access', { p_project: pid });
  if (access.error) throw fromPostgres(access.error);
  const a = access.data?.[0];
  if (!a?.can_read) throw new ApiError('forbidden', { reason: 'not_a_shaper' });

  if (feed) {
    const from = cursor === 'start' ? null : (cursor as FeedCursor);
    if (from && a.horizon_txid != null && a.horizon_id != null
        && !cursorBefore({ txid: String(a.horizon_txid), id: Number(a.horizon_id) }, from)) {
      throw new ApiError('stale_cursor', { reason: 'pruned' });
    }
    const res = await client.rpc('project_events_since', {
      p_project: pid, p_limit: capped, ...(from ? { p_after_txid: from.txid, p_after_id: from.id } : {}),
    });
    if (res.error) throw fromPostgres(res.error);
    const raw = res.data ?? [];
    const last = raw[raw.length - 1];
    const next = last ? encodeCursor({ txid: String(last.txid), id: Number(last.id) }) : q.after!;
    const kept = await visibleRows(client, raw.map(shape));
    return { items: kept, next, held_back: !!a.held_back };
  }

  const res = await client.rpc('project_changes', {
    p_project: pid, p_limit: capped, ...(q.before !== undefined ? { p_before: Number(q.before) } : {}),
  });
  if (res.error) throw fromPostgres(res.error);
  const raw = res.data ?? [];
  const next = raw.length === capped ? String(Math.min(...raw.map((r) => Number(r.id)))) : null;
  const kept = await visibleRows(client, raw.map(shape));
  return { items: kept, next, held_back: !!a.held_back };
}
