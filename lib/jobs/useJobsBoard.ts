'use client';

import { loadErrorText } from '@/lib/util/load-error';
import { useState, useEffect, useEffectEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { applyToJob, closeJob, listJobsPostedBy, listMyApplications, listOpenJobs, type JobWithRelations as Job, type MyApplication } from '@/lib/supabase/jobs';
import { logAuditAction } from '@/lib/supabase/audit';
import { notify } from '@/lib/supabase/notifications';
import { awaitOSUser } from '@/lib/os';
import { useSlowWhile } from '@/lib/util/useSlowWhile';

/**
 * The jobs board's data and what a person does to it: the open postings, my own postings and applications, and
 * applying and closing (each saves, tells the person if it failed, and notifies the poster). The page keeps only
 * what it shows: the tab, the search and the filters.
 */
export function useJobsBoard() {
  const { toast } = useToast();
  const router = useRouter();
  const confirm = useConfirm();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [myJobs, setMyJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  // After a few seconds of skeletons, say so: a silent wait reads as broken.
  const slow = useSlowWhile(loading, 6000);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [user, setUser] = useState<Awaited<ReturnType<typeof awaitOSUser>> | null>(null);
  // job id → my application's status
  const [applied, setApplied] = useState<Record<string, string>>({});
  const [myApps, setMyApps] = useState<MyApplication[]>([]);

  const showJobs = (rows: Promise<Job[]>) => rows
    .then((r) => setJobs(r))
    .catch((error: unknown) => {
      console.error(error);
      setLoadError(loadErrorText(error, 'Failed to load job listings'));
      setJobs([]);
    })
    .finally(() => setLoading(false));
  const loadJobs = () => {
    setLoading(true);
    setLoadError(null);
    return showJobs(listOpenJobs());
  };

  const loadMyJobs = (userId: string) => listJobsPostedBy(userId)
    .then((rows) => setMyJobs(rows))
    .catch(() => toast('Could not load your postings.', 'error'));

  const loadMyApplications = (userId: string) => listMyApplications(userId)
    .then((rows) => {
      setMyApps(rows);
      setApplied(Object.fromEntries(rows.filter((r) => r.jobs).map((r) => [r.jobs!.id, r.status])));
    })
    .catch(() => toast('Could not load your applications.', 'error'));

  const loadMine = useEffectEvent((userId: string) => { loadMyJobs(userId); void loadMyApplications(userId); });
  const loadBoard = useEffectEvent(() => { void showJobs(listOpenJobs()); });
  useEffect(() => {
    awaitOSUser().then((user) => {
      setUser(user);
      if (user) loadMine(user.id);
    });
    loadBoard();
  }, []);

  /** Applies with an optional note and tells the poster. */
  const handleApply = async (jobId: string, note: string): Promise<boolean> => {
    if (!user) { router.push('/auth'); return false; }
    let result: 'sent' | 'duplicate';
    try { result = await applyToJob(jobId, user.id, note); }
    catch { toast('Failed to submit application.', 'error'); return false; }
    if (result === 'duplicate') toast('You already applied to this job.', 'info');
    else {
      toast('Application sent.', 'success');
      const job = jobs.find((j) => j.id === jobId);
      if (job) {
        const notifyError = await notify(job.created_by, { type: 'application', title: `New application · ${job.title}`, body: note.trim() ? note.trim().slice(0, 300) : 'Someone applied to your posting.', link: `/jobs/${job.id}` }, user.id);
        if (notifyError) toast(`Application sent, but the poster wasn’t notified: ${notifyError}`, 'error');
      }
    }
    void loadMyApplications(user.id);
    return true;
  };

  const handleCloseJob = async (jobId: string) => {
    if (!await confirm('Close this job posting? It will stop accepting applications.')) return;
    try { await closeJob(jobId); }
    catch (error) { toast((error as { message?: string })?.message || 'Could not close job', 'error'); return; }
    if (user) logAuditAction(user.id, 'job_closed', 'job', jobId);
    toast('Job closed', 'success');
    if (user) loadMyJobs(user.id);
    loadJobs();
  };

  /** A new posting: refresh the board and my own postings. */
  const reloadAfterPost = () => { void loadJobs(); if (user) void loadMyJobs(user.id); };

  return { jobs, myJobs, loading, slow, loadError, user, applied, myApps, loadJobs, reloadAfterPost, handleApply, handleCloseJob };
}
