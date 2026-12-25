'use client';

// The gates a project has passed, newest first, under the Path map: when a phase moved on and what was carried or archived with it.
// Renders nothing until the project has passed one.

import React from 'react';
import { useLoad } from '@/lib/hooks/useLoad';
import { gateSummary, listPhaseGates } from '@/lib/supabase/phase-gates';

export function PhaseGateHistory({ projectId }: { projectId: string }) {
  const { data, error } = useLoad(`phase-gates:${projectId}`, () => listPhaseGates(projectId));
  if (error) return <p role="alert" style={{ fontSize: 12, color: 'var(--danger)' }}>Could not load the phase history.</p>;
  if (!data?.length) return null;
  return (
    <section aria-label="Phase history" style={{ marginBottom: 24 }}>
      <h2 style={{ fontSize: 12, letterSpacing: 'var(--caps-track)', textTransform: 'uppercase', color: 'var(--fg-muted)', margin: '0 0 8px' }}>Phase history</h2>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        {data.map((g) => (
          <li key={g.id} style={{ fontSize: 13, color: 'var(--fg)' }}>
            {gateSummary(g)} <time dateTime={g.decided_at} style={{ color: 'var(--fg-dim)' }}>· {new Date(g.decided_at).toLocaleDateString()}</time>
          </li>
        ))}
      </ul>
    </section>
  );
}
