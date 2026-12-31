'use client';

// Sparks (BACKLOG 3.88 P4b): what a person kept from a paste, a share or the API — everything that is not
// Capture — listed on the Overview until they make it something in the project (a spark, a Library reference
// or note) or dismiss it. The rules live in lib/api/handlers/intake.ts + promote.ts; this is only their client.

import React, { useState } from 'react';
import { Link2, Sparkles, StickyNote } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { useLoad } from '@/lib/hooks/useLoad';
import { listSparks, promoteIntake, setIntakeState, IntakeApiError, type ApiIntakeItem, type PromoteAs } from '@/lib/intake/client';
import { useStudio } from './StudioContext';
import s from './studio.module.css';

export function SparksPanel() {
  const { project } = useStudio();
  const { toast } = useToast();
  const [tab, setTab] = useState<'kept' | 'dismissed'>('kept');
  const [busyId, setBusyId] = useState<string | null>(null);
  const loaded = useLoad(`sparks:${project.id}:${tab}`, () => listSparks(project.id, tab));
  const items = loaded.data?.items ?? null;
  const failed = !!loaded.error;
  const load = loaded.reload;

  const act = async (item: ApiIntakeItem, run: () => Promise<void>) => {
    setBusyId(item.id);
    try {
      await run();
      await load();
    } catch (e) {
      toast(e instanceof IntakeApiError ? e.message : 'Could not do that just now.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const promote = (item: ApiIntakeItem, as: PromoteAs) => act(item, async () => {
    const r = await promoteIntake(project.id, item.id, { as });
    toast(r.created ? `Added to the project as “${r.entity.label}”.` : `Already in the project as “${r.entity.label}”.`, 'success');
  });
  const dismiss = (item: ApiIntakeItem) => act(item, async () => {
    await setIntakeState(project.id, item.id, 'dismissed');
    toast('Dismissed. Find it under Dismissed if you change your mind.', 'success');
  });
  const restore = (item: ApiIntakeItem) => act(item, async () => {
    await setIntakeState(project.id, item.id, 'kept');
    toast('Back in your kept sparks.', 'success');
  });

  return (
    <div className={s.panel} data-testid="sparks-panel">
      <div className={s.panelTitle} style={{ alignItems: 'center' }}>
        <Sparkles size={14} /> Sparks
        <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 6 }}>
          <Button type="button" variant={tab === 'kept' ? undefined : 'ghost'} size="sm" onClick={() => setTab('kept')}>Kept</Button>
          <Button type="button" variant={tab === 'dismissed' ? undefined : 'ghost'} size="sm" onClick={() => setTab('dismissed')}>Dismissed</Button>
        </span>
      </div>
      {failed ? (
        <p role="alert" className={s.hint}>Could not load your sparks. <Button type="button" variant="ghost" size="sm" onClick={() => void load()}>Try again</Button></p>
      ) : items === null ? (
        <p className={s.hint}>Loading your sparks…</p>
      ) : items.length === 0 ? (
        <p className={s.hint}>{tab === 'kept'
          ? 'Nothing kept yet. Paste something into the project or capture it from your phone, and it lands here first — then you make it a spark, a reference or a note.'
          : 'Nothing dismissed.'}</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 14 }}>
          {items.map((item) => {
            const busy = busyId === item.id;
            const firstLine = item.raw.split('\n').find((l) => l.trim()) ?? item.raw;
            return (
              <li key={item.id} style={{ display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 14, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {item.kind === 'url' && /^https?:\/\//i.test(item.raw.trim())
                    ? <a href={item.raw.trim()} target="_blank" rel="noreferrer">{firstLine}</a>
                    : firstLine}
                </div>
                <div className={s.hint}>
                  {item.kind === 'url' ? 'Link' : 'Note'} · {item.source} · {new Date(item.created_at).toLocaleDateString()}
                </div>
                {item.was_promoted && (
                  <p className={s.hint} style={{ margin: 0 }}>This was in the project before; that copy is gone, so it is back here.</p>
                )}
                {tab === 'kept' ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <Button type="button" size="sm" disabled={busy} onClick={() => void promote(item, 'spark')}><Sparkles size={13} /> Make spark</Button>
                    {item.kind === 'url' && (
                      <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void promote(item, 'reference')}><Link2 size={13} /> Reference</Button>
                    )}
                    <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void promote(item, 'note')}><StickyNote size={13} /> Note</Button>
                    {!item.was_promoted && (
                      <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void dismiss(item)}>Dismiss</Button>
                    )}
                  </div>
                ) : (
                  <div>
                    <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void restore(item)}>Restore</Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
