'use client';

// P0 (backlog 3.58): Production opens on the work. The lead is what this project needs next — the brain's own ranking,
// narrowed to the needs whose fix is a Production view — each one tap from its tool. Quiet when nothing is actionable
// for this viewer; the directory below stays whole.
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { fetchBrainInput, type BrainAssembly } from '@/lib/brain/assemble';
import { projectNeeds } from '@/lib/brain/needs';
import { useBrainMemory } from '@/lib/brain/memory';
import { productionLead } from '@/lib/brain/production-lead';
import { useGuidance } from '@/lib/guides/useGuidance';
import { useCurrentUser } from '@/lib/os/hooks';
import { effectiveOwner, useViewAs } from '@/lib/os/viewAs';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { PRODUCTION_VIEW_LABELS, type ProductionView } from '@/lib/os/progress';
import { useStudio } from '../StudioContext';

export function ProductionLead({ onView }: { onView: (view: ProductionView) => void }) {
  const { project, userId, isOwner } = useStudio();
  const { caps } = useMyCapabilities(project.id);
  const mode = useViewAs(project.id);
  const me = useCurrentUser().user;
  const role = me?.role ?? null;
  const memory = useBrainMemory(project.id, me?.id ?? null);
  const { state: guidance } = useGuidance(project.id, project.settings?.guidanceOff === true);
  const owner = effectiveOwner(isOwner, mode);
  const [assembly, setAssembly] = useState<BrainAssembly | null>(null);
  useEffect(() => {
    let alive = true;
    const run = async () => {
      const gathered = await fetchBrainInput(project.id, { viewer: { userId, isOwner: owner, role } }, { shared: true });
      if (alive) setAssembly(gathered);
    };
    void run();
    const onFocus = () => void run();
    window.addEventListener('focus', onFocus);
    return () => { alive = false; window.removeEventListener('focus', onFocus); };
  }, [project.id, userId, owner, role]);

  const items = useMemo(
    () => (assembly ? productionLead(projectNeeds(assembly.scenes, assembly.input).needs, { capabilities: caps, isOwner: owner }, { dismissed: memory.dismissed, guidance }) : []),
    [assembly, caps, owner, memory.dismissed, guidance],
  );
  if (items.length === 0) return null;
  return (
    <section aria-label="What this project needs next" data-testid="production-lead" style={{ margin: '0 0 16px', padding: '12px 14px', borderRadius: 14, border: '1px solid var(--line)', background: 'rgba(var(--ink-rgb), 0.04)' }}>
      <p style={{ margin: '0 0 8px', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--accent)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)' }}>Next up</p>
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
        {items.map((it) => (
          <li key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ flex: '1 1 220px', minWidth: 0, fontSize: 13, color: 'var(--fg)' }}><strong>{it.label}</strong> · {it.detail}</span>
            <Button type="button" variant="quiet" size="sm" onClick={() => onView(it.view)} aria-label={`${it.detail}. Open ${PRODUCTION_VIEW_LABELS[it.view]}`}>
              {PRODUCTION_VIEW_LABELS[it.view]} <ArrowRight size={12} aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
