// The project's facts, kept current when anyone changes the data they are read from (3.79 c). The fact read (`project_state`,
// lib/os/facts) is fresh on a save made in this window, on coming back to the tab, and on this announcement; this module makes
// a change by a crew member, another tab or a background job announce too, so the Path, the phase panel and the hub follow the
// project instead of waiting for the next focus. One channel per project however many panels listen; the topic is allowed by
// the `project:<id>:…` rule in realtime.messages, so no migration.
import { supabase } from '@/lib/supabase/client';
import { announceProgressChange } from '@/lib/supabase/progress';

/** The tables the fact read counts or reads, all in the realtime publication and all carrying `project_id`. A table outside the
 * publication makes the whole subscription fail, so `scripts` waits (kept out of the publication on purpose: the heaviest write). */
export const FACT_TABLES = [
  'scenes', 'shoot_days', 'call_sheets', 'production_records', 'characters', 'character_castings', 'project_items',
  'entities', 'links', 'shots', 'project_locations', 'post_cuts', 'project_crew', 'budget_items', 'deliverables',
] as const;

/** A burst of changes (a paste, an import, a renumbered shoot) is one announcement, after it settles. */
export const FACTS_SETTLE_MS = 3000;

type Watch = { count: number; stop: () => void };
const watches = new Map<string, Watch>();

function open(projectId: string): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const changed = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = null; announceProgressChange(projectId); }, FACTS_SETTLE_MS);
  };
  let channel = supabase.channel(`project:${projectId}:facts`, { config: { private: true } });
  for (const table of FACT_TABLES) {
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `project_id=eq.${projectId}` }, changed);
  }
  channel.subscribe();
  return () => {
    if (timer) clearTimeout(timer);
    void supabase.removeChannel(channel);
  };
}

/** Starts listening for the project (once, however many panels ask); returns the way to stop. The last stop closes the channel. */
export function watchProjectFacts(projectId: string): () => void {
  let w = watches.get(projectId);
  if (!w) { w = { count: 0, stop: open(projectId) }; watches.set(projectId, w); }
  w.count++;
  let done = false;
  return () => {
    if (done) return;
    done = true;
    const cur = watches.get(projectId);
    if (!cur || --cur.count > 0) return;
    cur.stop();
    watches.delete(projectId);
  };
}
