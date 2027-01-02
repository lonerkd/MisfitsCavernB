'use client';

// A performer's own list of the self-tapes they sent through request links: the role, when, where it stands, the link they
// sent, and a way to withdraw one the team has not looked at. Read through a definer function that returns only the caller's
// own rows; the project is named while the tape's link is open, as the link itself names it, and not after it closes.

import React, { useEffect, useState } from 'react';
import { useOSGate } from '@/lib/os';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { listMyTapes, withdrawMyTape, type MyTape } from '@/lib/supabase/casting';
import c from './cast.module.css';
import { SkeletonList } from '@/components/ui/Skeleton';
import { PillZone } from '@/components/island/PillZone';
import { usePillStage } from '@/lib/os/PillContext';
import { PlainButton } from '@/components/ui/PlainButton';

const STATUS: Record<MyTape['status'], string> = {
  new: 'Sent, not looked at yet',
  accepted: 'Added to the shortlist',
  dismissed: 'Looked at by the casting team',
};

export default function MyTapesPage() {
  const { user, isLoading } = useOSGate();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState<MyTape[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    listMyTapes().then(
      (r) => { if (alive) setRows(r); },
      (e) => { console.error('Failed to load my self-tapes:', e); if (alive) setFailed(true); },
    );
    return () => { alive = false; };
  }, [user?.id]);

  usePillStage({ module: 'cast', title: 'Your tapes', fields: [{ label: 'Sent', value: rows ? `${rows.length}` : '—' }] });

  const withdraw = async (t: MyTape) => {
    if (!await confirm(`Withdraw your tape for ${t.character_name}? The casting team will no longer see it.`)) return;
    try { await withdrawMyTape(t.id); setRows((p) => (p ?? []).filter((x) => x.id !== t.id)); toast('Tape withdrawn.', 'success'); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not withdraw the tape', 'error'); }
  };

  return (
    <div className={c.page}>
      <div className={c.frame}>
        <p className={c.eyebrow}>Self-tapes</p>
        <h1 className={c.title}>Your tapes</h1>
        <p className={c.lead}>Every tape you sent through a casting link. Open the link again to replace a tape the team has not looked at.</p>
        {(isLoading || (rows === null && !failed)) && <SkeletonList label="Loading your tapes" rows={3} height={40} gap={8} />}
        {failed && <p className={c.banner} role="alert">Couldn’t load your tapes. Check your connection and reload the page.</p>}
        {rows && rows.length === 0 && <p className={c.banner} role="status">You have not sent a tape yet. When a casting team gives you a link, it opens the form to send one.</p>}
        {rows && rows.length > 0 && (
          <ul className={c.list} data-testid="my-tapes">
            {rows.map((t) => (
              <PillZone key={t.id} descriptor={{ module: 'cast', title: t.character_name, fields: [{ label: 'Tape', value: STATUS[t.status] }], actions: [
                { id: `open-tape-${t.id}`, slot: 'open', label: '→ Open tape link', onClick: () => window.open(t.url, '_blank', 'noopener,noreferrer') },
                ...(t.status === 'new' ? [{ id: `withdraw-tape-${t.id}`, slot: 'more' as const, label: 'Withdraw tape', onClick: () => void withdraw(t) }] : []),
              ] }}>
              <li className={c.item}>
                <div className={c.role}>{t.character_name}</div>
                <div className={c.meta}>{t.project_title ? `${t.project_title} · ` : ''}{new Date(t.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · {STATUS[t.status]}</div>
                <a className={c.link} href={t.url} target="_blank" rel="noopener noreferrer nofollow">{t.url}</a>
                {t.note && <div className={c.meta} style={{ whiteSpace: 'pre-wrap' }}>{t.note}</div>}
                {t.status === 'new' && <PlainButton type="button" className={c.ghost} onClick={() => void withdraw(t)}>Withdraw</PlainButton>}
              </li>
              </PillZone>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
