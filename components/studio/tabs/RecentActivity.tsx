'use client';

// The project's recent activity, read so that a failed read is never mistaken
// for a quiet project: "Nothing yet" only shows after a read has answered. A
// later failed refresh keeps the rows already read, under the error.

import { useEffect } from 'react';
import Avatar from '@/components/ui/Avatar';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useLoad } from '@/lib/hooks/useLoad';
import { supabase } from '@/lib/supabase/client';
import { getProjectActivities, collapseActivity, type ActivityRun } from '@/lib/supabase/activity';
import { ErrorBar } from '../ui';
import s from '../studio.module.css';

const NONE: ActivityRun[] = [];

export function useProjectActivity(projectId: string) {
  const read = useLoad(projectId, async () => ({
    projectId,
    rows: collapseActivity(await getProjectActivities(projectId, 40)).slice(0, 8),
  }));
  const { reload } = read;

  useEffect(() => {
    // RLS already limits events to what this user may see; reload on ours.
    const channel = supabase
      .channel(`activity:${projectId}:${Math.random().toString(36).slice(2)}`, { config: { private: true } })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity_feed' }, (p) => {
        if ((p.new as { metadata?: { project_id?: string } })?.metadata?.project_id === projectId) reload();
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [projectId, reload]);

  useEffect(() => { if (read.error) console.error('Failed to read the project activity:', read.error); }, [read.error]);

  const known = !!read.data && read.data.projectId === projectId;
  return { rows: known ? read.data!.rows : NONE, known, failed: !!read.error, reload };
}

export function ActivityList({ activity, emptyText }: { activity: ReturnType<typeof useProjectActivity>; emptyText: string }) {
  const { rows, known, failed, reload } = activity;
  return (
    <div className={s.stack} style={{ gap: 12 }}>
      {failed && <ErrorBar message="Could not read the project’s recent activity." onRetry={reload} />}
      {!known && !failed && <SkeletonList label="Loading recent activity" rows={3} height={32} />}
      {known && !failed && rows.length === 0 && <p className={s.hint}>{emptyText}</p>}
      {rows.map((a) => (
        <div key={a.id} className={s.row} style={{ alignItems: 'flex-start' }}>
          <Avatar src={a.profiles?.avatar_url} name={a.profiles?.username || '?'} size={24} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12 }}><strong>{a.profiles?.username || 'Someone'}</strong> <span className={s.muted}>{a.action}</span>{a.count > 1 && <span className={s.muted}> ×{a.count}</span>}</div>
            <div className={s.hint}>{new Date(a.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
