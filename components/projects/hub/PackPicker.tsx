'use client';

// "Also is…" — the companion formats a project carries (a feature with a companion podcast). Each one lays its phases and milestones
// alongside the main format's (lib/os/packs.ts): a phase is skipped only when every pack skips it. Owner only; saved by the caller.

import React from 'react';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { useFormats } from '@/lib/formats/formats';
import { useProjectProgress } from '@/lib/hooks/useProjectProgress';
import { MAX_COMPANIONS, setPack, toPacks } from '@/lib/os/packs';

export function PackPicker({ projectId, packs, onChange, accent }: { projectId: string; packs: string[]; onChange: (next: string[]) => void; accent: string }) {
  const { formats, loading } = useFormats();
  const { signals } = useProjectProgress(projectId);
  const main = signals?.project_type ?? null;
  const chosen = toPacks(packs, main);
  const options = formats.filter((f) => f.name.toLowerCase() !== (main ?? '').toLowerCase());
  if (loading || !options.length) return null;
  return (
    <div role="group" aria-label="Also is">
      <div style={{ fontFamily: 'var(--mono)', fontSize: 'max(8px, var(--mc-min-font, 0px))', color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', margin: '10px 0 6px' }}>Also is (companion formats)</div>
      <div style={{ fontSize: 11, color: 'var(--fg-dim)', marginBottom: 6 }}>
        A feature with a companion podcast, a series with a making-of. A phase stays unless every format skips it.
      </div>
      {options.map((f) => {
        const on = chosen.some((c) => c.toLowerCase() === f.name.toLowerCase());
        return (
          <div key={f.name} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0' }}>
            <span style={{ flex: 1, fontSize: 11 }}>{f.name}</span>
            {!on && chosen.length >= MAX_COMPANIONS
              ? <span style={{ fontSize: 11, color: 'var(--fg-dim)' }}>Up to {MAX_COMPANIONS}</span>
              : <DiscSwitch on={on} onChange={() => onChange(setPack(chosen, f.name, !on, main))} label={`also ${f.name}`} accent={accent} />}
          </div>
        );
      })}
    </div>
  );
}
