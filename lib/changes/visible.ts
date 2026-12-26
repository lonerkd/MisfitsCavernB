// The per-row filter (build pack slice 3, 3.2, Δ9). The log's own policy is project-level (shapers, plus budget and
// paperwork capabilities). These tables' read policies are narrower than the project (a hidden file, a private board),
// so an event on one of their rows is kept only when the reader can select that row now. A removal there is dropped:
// the row is gone, and nothing can prove the reader could see it while it existed. One module for the API and the page.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';

export const ROW_SCOPED = ['media', 'mood_boards', 'mood_board_items', 'project_documents'] as const;
type RowScoped = (typeof ROW_SCOPED)[number];

export interface RowRef { table: string; row_id: string; op: string }

export async function visibleRows<T extends RowRef>(client: SupabaseClient<Database>, events: readonly T[]): Promise<T[]> {
  const scoped = new Set<string>(ROW_SCOPED);
  const want = new Map<RowScoped, Set<string>>();
  for (const e of events) {
    if (!scoped.has(e.table) || e.op === 'delete') continue;
    const t = e.table as RowScoped;
    if (!want.has(t)) want.set(t, new Set());
    want.get(t)!.add(e.row_id);
  }
  const seen = new Map<string, Set<string>>();
  for (const [table, ids] of want) {
    const { data, error } = await client.from(table).select('id').in('id', [...ids]);
    if (error) throw error;
    seen.set(table, new Set((data ?? []).map((r: { id: string }) => r.id)));
  }
  return events.filter((e) => !scoped.has(e.table) || (e.op !== 'delete' && (seen.get(e.table)?.has(e.row_id) ?? false)));
}
