'use client';

// A performer's self-tape page. The casting team makes a link for a role; whoever opens it signs in (proxy.ts), reads the role and
// the production's title, and pastes a link to their tape: nothing is uploaded. The tape waits in the casting team's list for the
// role until they add the performer to the shortlist or dismiss it. Read and written through two functions that need the link's
// exact token (get_casting_tape_request / submit_casting_tape); a closed, expired or unknown link all look the same.

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useOSGate } from '@/lib/os';
import { useToast } from '@/components/ui/Toast';
import { getTapeRequest, getMyUsername, submitTape, type TapeRequestView } from '@/lib/supabase/casting';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import c from './cast.module.css';
import { SkeletonList } from '@/components/ui/Skeleton';

const STATUS_NOTE: Record<string, string> = {
  new: 'Sent. The casting team has not looked at it yet; you can replace the link until they do.',
  accepted: 'The casting team added you to the shortlist for this role.',
  dismissed: 'The casting team has looked at your tape. They will be in touch if they want to take it further.',
};

export default function CastTapePage() {
  const { token } = useParams<{ token: string }>();
  const { user, isLoading } = useOSGate();
  const { toast } = useToast();
  const [view, setView] = useState<TapeRequestView | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const uid = user?.id;
    if (!uid || !token) return;
    let alive = true;
    (async () => {
      try {
        const [v, p] = await Promise.all([
          getTapeRequest(token),
          getMyUsername(uid).catch(() => ''),
        ]);
        if (!alive) return;
        setView(v);
        setName(v?.mine?.name ?? p);
        setUrl(v?.mine?.url ?? '');
        setNote(v?.mine?.note ?? '');
      } catch (e) { console.error('Failed to open the self-tape link:', e); if (alive) setFailed(true); }
    })();
    return () => { alive = false; };
  }, [user?.id, token]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !view) return;
    setBusy(true);
    try {
      await submitTape(token, { name, url, note });
      toast('Your tape is sent.', 'success');
      setView({ ...view, mine: { name: name.trim(), url: url.trim(), note: note.trim() || null, status: 'new' } });
    } catch (err) { toast(err instanceof Error ? err.message : 'Could not send your tape', 'error'); }
    finally { setBusy(false); }
  };

  const locked = !!view?.mine && view.mine.status !== 'new';
  return (
    <div className={c.page}>
      <div className={c.frame}>
        <p className={c.eyebrow}>Self-tape</p>
        {(isLoading || (view === undefined && !failed)) && <SkeletonList label="Loading the self-tape" rows={3} height={48} gap={10} />}
        {failed && <p className={c.banner} role="alert">Couldn’t open this link. Check your connection and reload the page.</p>}
        {view === null && (
          <>
            <h1 className={c.title}>This link is not open</h1>
            <p className={c.banner} role="status">It may have been closed or have run out. Ask the casting team for a new one.</p>
          </>
        )}
        {view && (
          <>
            <h1 className={c.title}>{view.character_name}</h1>
            <p className={c.lead}>Casting for {view.project_title}. Paste a link to your self-tape (YouTube, Vimeo or a private cloud link) and the casting team will see it. Nothing is uploaded here.</p>
            {view.mine && <p className={c.banner} role="status">{STATUS_NOTE[view.mine.status]}</p>}
            <form className={c.form} onSubmit={send}>
              <label className={c.label}>Your name
                <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required disabled={locked} autoComplete="name" />
              </label>
              <label className={c.label}>Link to your tape
                <Input value={url} onChange={(e) => setUrl(e.target.value)} type="url" inputMode="url" placeholder="https://" maxLength={2000} required disabled={locked} />
              </label>
              <label className={c.label}>A note for the team (optional)
                <Textarea autoResize={false} style={{ marginBottom: 'var(--s-8)' }} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={3} disabled={locked} />
              </label>
              {!locked && <Button variant="primary" type="submit" style={{ justifySelf: 'start' }} disabled={busy || !name.trim() || !url.trim()}>{view.mine ? 'Replace my tape' : 'Send my tape'}</Button>}
            </form>
            <Link href="/cast" className={c.eyebrow} style={{ color: 'var(--accent)' }}>See all the tapes you sent →</Link>
          </>
        )}
      </div>
    </div>
  );
}
