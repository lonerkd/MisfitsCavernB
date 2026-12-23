import { supabase } from './client';
import { awaitOSUser } from '@/lib/os';
import type { Json } from './database.types';

export interface Activity {
  id: string;
  user_id: string;
  action: string;
  target_type: string;
  target_id: string;
  metadata?: any;
  created_at: string;
  profiles?: {
    username: string;
    avatar_url?: string;
  };
}

/**
 * Record an action in the activity feed. Entries about a project must carry
 * its id (metadata.project_id): only then can its members see them, and
 * nobody else can. A 'project' target is scoped automatically; pass
 * `{ project_id }` for anything else inside a project (scenes, beats…).
 * Unscoped entries are visible to their author only.
 */
export async function logActivity(action: string, targetType: string, targetId: string, metadata: Record<string, unknown> = {}) {
  const user = await awaitOSUser();
  if (!user) return null;

  const scoped = targetType === 'project' && !metadata.project_id ? { ...metadata, project_id: targetId } : metadata;
  const { data, error } = await supabase
    .from('activity_feed')
    .insert({
      user_id: user.id,
      action,
      target_type: targetType,
      target_id: targetId,
      metadata: scoped as Json,
    })
    .select()
    .single();

  if (error) {
    console.error('Error logging activity:', error);
    return null;
  }
  return data;
}

export type ActivityRun = Activity & { count: number };

/**
 * Collapse consecutive entries by the same person with the same action into one ("moved to production" seven times in a minute
 * reads once, with a count). The input is newest first; the run keeps its newest entry's time.
 */
export function collapseActivity(list: Activity[]): ActivityRun[] {
  const out: ActivityRun[] = [];
  for (const a of list) {
    const last = out[out.length - 1];
    if (last && last.user_id === a.user_id && last.action === a.action) last.count += 1;
    else out.push({ ...a, count: 1 });
  }
  return out;
}

/** Recent activity in one project. Throws when the read fails, so it never passes for a quiet project. */
export async function getProjectActivities(projectId: string, limit = 10) {
  const { data, error } = await supabase
    .from('activity_feed')
    .select('*, profiles(username, avatar_url)')
    .eq('metadata->>project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data as Activity[];
}
