'use client';

// The help "Stuck?" opens (BACKLOG 3.80, stream G): loaded only when pressed, so a card that never asks ships none of it.
// What it says is `lib/craft/unstuck.ts`; this reads the Path and the story structure it needs, and draws it.

import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { unstuck, type UnstuckStep } from '@/lib/craft/unstuck';
import { formOf } from '@/lib/story/forms';
import { defaultStructure, getStructure } from '@/lib/story/structures';
import { useStoryChoice } from '@/lib/story/useStoryChoice';
import { readSignals } from '@/lib/supabase/progress';
import { computeProgress } from '@/lib/os/progress';
import { placeHref } from '@/lib/os/place-href';
import type { UnstuckPanelProps } from './UnstuckPanel';

export function UnstuckHelp({ projectId, format, entity, status, entities, links, scenes, onOpen, onClose }: UnstuckPanelProps & { onClose: () => void }) {
  const form = formOf(format);
  const story = useStoryChoice(entity.kind === 'scene' ? projectId : null, format);
  const [attempt, setAttempt] = useState(0);
  const [steps, setSteps] = useState<UnstuckStep[] | null>(null);
  const [stepsFailed, setStepsFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    readSignals(projectId).then(
      (s) => {
        if (!alive) return;
        const progress = s ? computeProgress(s) : null;
        setSteps(progress?.phased ? progress.nextSteps.map((m) => ({ id: m.id, label: m.label, hint: m.hint, href: placeHref(m.place, projectId) })) : []);
      },
      () => { if (alive) { setSteps([]); setStepsFailed(true); } },
    );
    return () => { alive = false; };
  }, [projectId]);

  const position = useMemo(() => {
    if (entity.kind !== 'scene' || !scenes?.length) return null;
    // The script's order is the ordinal; scene numbers can be held or locked out of order.
    const ordered = [...scenes].sort((a, b) => (a.ordinal ?? a.scene_number) - (b.ordinal ?? b.scene_number) || a.scene_number - b.scene_number);
    const i = ordered.findIndex((s) => s.id === entity.id);
    if (i < 0) return null;
    return ordered.length > 1 ? i / (ordered.length - 1) : 0;
  }, [entity.kind, entity.id, scenes]);

  // A scene is asked its structure's question only once the project's choice is read; never a guess over an unread choice.
  const structure = entity.kind === 'scene' && story.loaded ? getStructure(story.shown ?? defaultStructure(form)) ?? null : null;
  const help = unstuck({ form, entity, status, entities, links, position, structure, nextSteps: steps ?? [], attempt });

  const heading: React.CSSProperties = { margin: '12px 0 4px', fontSize: 12, color: 'var(--fg-muted)', fontWeight: 600 };
  return (
    <section aria-label="Stuck? Help with this" style={{ flexBasis: '100%', boxSizing: 'border-box', marginTop: 4, padding: 12, borderRadius: 14, border: '1px solid var(--border-2)', background: 'var(--surface)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <strong style={{ fontSize: 14, color: 'var(--fg-strong)' }}>Stuck on {entity.label}?</strong>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
          <Button type="button" variant="quiet" size="sm" onClick={() => setAttempt((n) => n + 1)}>Another</Button>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>Close</Button>
        </span>
      </div>

      <h3 style={heading}>Try this</h3>
      <p style={{ margin: 0, fontSize: 14 }}>{help.constraint}</p>

      <h3 style={heading}>Ask yourself</h3>
      <p style={{ margin: 0, fontSize: 14 }}>{help.question.text}</p>
      <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--fg-muted)' }}>{help.question.from}</p>

      <h3 style={heading}>Look at</h3>
      {help.references.length === 0
        ? <p style={{ margin: 0, fontSize: 13, color: 'var(--fg-muted)' }}>Nothing to point to yet. Link things to it, or add references to the Library, and they will show here.</p>
        : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4 }}>
            {help.references.map((r) => (
              <li key={r.id}>
                {onOpen
                  ? <Button type="button" variant="quiet" size="sm" fullWidth onClick={() => onOpen(r.id)} style={{ justifyContent: 'flex-start', textAlign: 'left' }}>{r.label}</Button>
                  : <span style={{ fontSize: 14 }}>{r.label}</span>}
                <span style={{ display: 'block', fontSize: 12, color: 'var(--fg-muted)', marginTop: 2 }}>{r.why}</span>
              </li>
            ))}
          </ul>
        )}

      {help.instead && (
        <>
          <h3 style={heading}>Or work on this instead</h3>
          <p style={{ margin: 0, fontSize: 14 }}>The Path says “{help.instead.label}” is ready. {help.instead.hint}</p>
          <Button href={help.instead.href} variant="quiet" size="sm" style={{ marginTop: 6 }}>Go there</Button>
        </>
      )}
      {stepsFailed && <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--fg-muted)' }}>Could not read the Path just now, so there is no other step to suggest.</p>}
    </section>
  );
}
