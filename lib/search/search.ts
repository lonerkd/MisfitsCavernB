// Suite-wide search (public.search_suite): what each kind of result is called
// and where it opens. The search knows where the person is (SearchContext):
// the open project's results lead, and the Library board in view leads within it. Pure except for `searchSuite`, which asks the database
// with the caller's rights.

import { supabase } from '@/lib/supabase/client';

export type HitKind = 'project' | 'script' | 'scene' | 'character' | 'media' | 'location' | 'document' | 'task' | 'note' | 'item' | 'job' | 'person';

export interface SearchHit {
  kind: HitKind;
  id: string;
  project_id: string | null;
  title: string;
  detail: string | null;
  rank: number;
}

export const HIT_KINDS: Record<HitKind, { label: string; group: string }> = {
  project: { label: 'Project', group: 'Projects' },
  script: { label: 'Script', group: 'Scripts' },
  scene: { label: 'Scene', group: 'Scenes' },
  character: { label: 'Character', group: 'Characters' },
  media: { label: 'Library', group: 'Library' },
  location: { label: 'Location', group: 'Locations' },
  document: { label: 'Paperwork', group: 'Paperwork' },
  task: { label: 'Task', group: 'Tasks' },
  note: { label: 'Cut note', group: 'Cut notes' },
  item: { label: 'Thing', group: 'Things' },
  job: { label: 'Job', group: 'Jobs' },
  person: { label: 'Person', group: 'People' },
};

/**
 * Where a result opens. Studio views work on the active project, so for
 * those the caller makes `project_id` active first (`needsProject`).
 */
export function hitTarget(hit: Pick<SearchHit, 'kind' | 'id' | 'project_id'>): { href: string; needsProject: boolean } {
  switch (hit.kind) {
    case 'project': return { href: `/projects/${hit.id}`, needsProject: false };
    case 'script': return { href: `/editor?script=${hit.id}`, needsProject: false };
    case 'task': return { href: `/projects/${hit.project_id}#production`, needsProject: false };
    case 'job': return { href: '/jobs', needsProject: false };
    case 'person': return { href: `/crew/${hit.id}`, needsProject: false };
    // A scene, character, location, library item or document opens its card (the entity shares the row's id) over the tool that lists it; where the card is off the id is ignored.
    case 'scene': return { href: `/studio?tab=story&section=scenes&card=${hit.id}`, needsProject: true };
    case 'character': return { href: `/studio?tab=story&section=characters&card=${hit.id}`, needsProject: true };
    case 'media': return { href: `/studio?tab=library&card=${hit.id}`, needsProject: true };
    case 'location': return { href: `/studio?tab=production&view=locations&card=${hit.id}`, needsProject: true };
    case 'document': return { href: `/studio?tab=production&view=paperwork&card=${hit.id}`, needsProject: true };
    case 'note': return { href: '/studio?tab=post', needsProject: true };
    // A project's own things (any kind its pack or owner names) are listed on the Studio's home.
    case 'item': return { href: '/studio?tab=overview', needsProject: true };
  }
}

/** Worth asking the database: at least two letters or digits. */
export const searchable = (q: string) => q.replace(/[^\p{L}\p{N}]+/gu, '').length >= 2;

/** Where the person is: what is in this project leads, and a Library item on this board leads within the Library. */
export interface SearchContext {
  projectId?: string | null;
  board?: string | null;
}

export async function searchSuite(q: string, limit = 30, client: Pick<typeof supabase, 'rpc'> = supabase, context: SearchContext = {}): Promise<SearchHit[]> {
  if (!searchable(q)) return [];
  const withContext = !!(context.projectId || context.board);
  const { data, error } = await client.rpc('search_suite', {
    p_query: q,
    p_limit: limit,
    ...(context.projectId ? { p_project: context.projectId } : {}),
    ...(context.board ? { p_board: context.board } : {}),
  });
  // A database that does not have the context arguments yet (the app deploys before its migration is applied, and a
  // preview may point at a database a step behind) answers PGRST202, no such function: search without the context.
  if (error && withContext && error.code === 'PGRST202') return searchSuite(q, limit, client);
  if (error) throw new Error(error.message);
  return (data ?? []) as SearchHit[];
}
