'use client';

// P0 (backlog 3.58): Production opens on the work. The lead is what this project needs next — the brain's own ranking,
// narrowed to the needs whose fix is a Production view — each one tap from its tool. Quiet when nothing is actionable
// for this viewer; the directory below stays whole.
import React, { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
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

// A phone held sideways is about 390px tall: the lead keeps one line there, so the tool under it still starts on the first screen.
const SHORT = '(max-height: 500px)';
const subscribeShort = (cb: () => void) => {
  if (typeof window.matchMedia !== 'function') return () => {};
  const mq = window.matchMedia(SHORT);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
const shortSnapshot = () => typeof window.matchMedia === 'function' && window.matchMedia(SHORT).matches;

/**
 * A tool that leads with its own list of what is owed (the Breakdown's readiness, "Next in Pre-Production") says so here, and the
 * strip above it stands down: one "next" at the top of a tool, not two stacked (owner, 2026-12-28). The brief's open questions the
 * strip carries stay on the project page and in the Path.
 */
export const OwnLeadContext = createContext<{ own: boolean; setOwn: (own: boolean) => void }>({ own: false, setOwn: () => {} });

/** A tool with a lead of its own calls this while that lead is on screen. */
export function useOwnsLead(active: boolean) {
  const { setOwn } = useContext(OwnLeadContext);
  useEffect(() => {
    setOwn(active);
    return () => setOwn(false);
  }, [active, setOwn]);
}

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

  const short = useSyncExternalStore(subscribeShort, shortSnapshot, () => false);
  const { own } = useContext(OwnLeadContext);
  const all = useMemo(
    () => (assembly ? productionLead(projectNeeds(assembly.scenes, assembly.input).needs, { capabilities: caps, isOwner: owner }, { dismissed: memory.dismissed, guidance }) : []),
    [assembly, caps, owner, memory.dismissed, guidance],
  );
  const items = own ? [] : short ? all.slice(0, 1) : all;
  if (items.length === 0) return null;
  return (
    <section aria-label="What this project needs next" data-testid="production-lead" style={{ margin: short ? '0 0 8px' : '0 0 16px', padding: short ? '6px 12px' : '12px 16px', borderRadius: 14, border: '1px solid var(--line)', background: 'rgba(var(--ink-rgb), 0.04)' }}>
      {!short && <p style={{ margin: '0 0 8px', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--accent)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)' }}>Next up</p>}
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
        {items.map((it) => (
          <li key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ flex: '1 1 220px', minWidth: 0, fontSize: 13, color: 'var(--fg)' }}><strong>{it.label}</strong> · {it.detail}</span>
            <Button type="button" variant="quiet" size="sm" onClick={() => onView(it.view)} aria-label={`${it.detail}. Open ${PRODUCTION_VIEW_LABELS[it.view]}`}>
              {PRODUCTION_VIEW_LABELS[it.view]} →
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
