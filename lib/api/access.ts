// Can this person open this project? (build pack slice 8, 2.2, Λ15). The `projects` policy shows a project to more
// people than the suite lets in (pending crew, public projects), so the API asks what `internal.can_access_project`
// asks: the creator, or confirmed crew on a project that is not private. Anything else is 404, never 403.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/database.types';
import { ApiError, fromPostgres } from './errors';

type Client = SupabaseClient<Database>;
type ProjectRow = Database['public']['Tables']['projects']['Row'];

export interface OpenProject<C extends keyof ProjectRow> { project: Pick<ProjectRow, C | 'id' | 'creator_id' | 'visibility'>; role: string }

export async function openProject<C extends keyof ProjectRow>(client: Client, userId: string, pid: string, cols: readonly C[]): Promise<OpenProject<C>> {
  const want = [...new Set(['id', 'creator_id', 'visibility', ...cols])].join(', ');
  const p = await client.from('projects').select(want).eq('id', pid).maybeSingle();
  if (p.error) throw fromPostgres(p.error);
  const project = p.data as unknown as OpenProject<C>['project'] | null;
  if (!project) throw new ApiError('not_found');
  if (project.creator_id === userId) return { project, role: 'owner' };
  if (project.visibility === 'private') throw new ApiError('not_found');
  const c = await client.from('project_crew').select('role, status').eq('project_id', pid).eq('user_id', userId).maybeSingle();
  if (c.error) throw fromPostgres(c.error);
  if (!c.data || (c.data.status ?? 'confirmed') !== 'confirmed') throw new ApiError('not_found');
  return { project, role: c.data.role || 'crew' };
}
