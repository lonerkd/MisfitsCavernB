'use client';

// Post's view of the Sound section (BACKLOG 3.51): the finishing path's sound and music steps, the cue sheet's licence state, and
// the way to the Production tab's Sound reports, Spotting and Cue sheet. Read-only; the work is done where the links go.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { finishSteps } from '@/lib/os/finish';
import { useProgressContext } from '@/components/progress/LockedTool';
import { listRecords } from '@/lib/supabase/productionRecords';
import type { Cue } from '@/lib/studio/cues';
import { SOUND_VIEWS, licenceLine, productionViewHref, soundSteps } from '@/lib/audio/sound-post';
import { Button } from '@/components/ui/Button';

export function SoundPost({ projectId }: { projectId: string }) {
  const progress = useProgressContext();
  const signals = progress?.signals ?? null;
  const [cues, setCues] = useState<Cue[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    listRecords(projectId, 'cues')
      .then((r) => { if (alive) { setCues(r as unknown as Cue[]); setFailed(false); } })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [projectId, attempt]);

  const steps = useMemo(() => soundSteps(finishSteps(signals)), [signals]);
  const line = cues ? licenceLine(cues) : null;

  return (
    <section aria-label="Sound in post" className="mc-card" style={{ border: '1px solid var(--hairline)', borderRadius: 'var(--r-md)', padding: 16, display: 'grid', gap: 10, marginBottom: 20 }}>
      <h3 className="mc-title text-base">Sound in post</h3>
      {steps.length > 0 && (
        <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 4 }}>
          {steps.map((s) => (
            <li key={s.key} className="mc-text text-sm">
              <strong>{s.label}</strong>: {s.text}{s.blocker ? `. ${s.blocker}` : ''}
            </li>
          ))}
        </ul>
      )}
      {failed
        ? <p className="mc-text text-sm" role="alert">Could not read the cue sheet. <Button variant="quiet" size="sm" onClick={() => setAttempt((n) => n + 1)}>Retry</Button></p>
        : cues && <p className="mc-text text-sm" style={{ color: 'var(--fg-muted)' }}>{line ?? 'No music cues yet.'}</p>}
      <nav aria-label="Sound work in Production" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {SOUND_VIEWS.map((v) => (
          <Link key={v.view} href={productionViewHref(projectId, v.view)} className="mc-text text-sm" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, textDecoration: 'underline' }}>{v.label}</Link>
        ))}
      </nav>
    </section>
  );
}
