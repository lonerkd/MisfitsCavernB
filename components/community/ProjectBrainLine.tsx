'use client';

// The project brain on Home (Project Brain B3): one quiet line under a
// project's name, and only when the brain has something this viewer can
// act on — the owner's closed decision (Nov 26 2026) is that Home stays
// quiet otherwise: no line for a clear project, no line for a need that
// belongs to someone else, no line at all while the read is still loading
// or could not be gathered. The line is the ranking's top answer for this
// project, linked to where the fix happens.

import { useEffect, useRef, useState, type RefObject } from 'react';
import Link from 'next/link';
import { fetchBrainInput } from '@/lib/brain/assemble';
import { useBrainMemory } from '@/lib/brain/memory';
import { projectNeeds, type ProjectNeed, type ProjectNeeds } from '@/lib/brain/needs';
import { recommend } from '@/lib/brain/rank';
import { whyNeed } from '@/lib/brain/why';
import { useGuidance } from '@/lib/guides/useGuidance';
import type { ProjectSettings } from '@/lib/types/settings';
import { useCurrentUser } from '@/lib/os/hooks';
import { placeHref } from '@/lib/os/progress';
import { useCapabilityLabel, useMyCapabilities } from '@/lib/roles/capabilities';

/**
 * The line reads its project only once its card is near the screen and the page around it has finished its own reads
 * (`ready`): each read is a whole project's assembly (some thirty requests), and Home used to start one for every card at
 * once, before the day's own data had loaded, which kept the page waiting for many seconds.
 */
export function ProjectBrainLine({ projectId, isOwner, ready = true }: { projectId: string; isOwner: boolean; ready?: boolean }) {
  const { ref, seen } = useNearScreen();
  if (!seen || !ready) return <span ref={ref} aria-hidden style={{ display: 'block', height: 0 }} />;
  return <BrainLineRead projectId={projectId} isOwner={isOwner} />;
}

/** True once the spot has come within a screen of the viewport (or at once where there is no IntersectionObserver). */
function useNearScreen(): { ref: RefObject<HTMLSpanElement | null>; seen: boolean } {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (seen || !el) return;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: '400px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return { ref, seen };
}

function BrainLineRead({ projectId, isOwner }: { projectId: string; isOwner: boolean }) {
  const caps = useMyCapabilities(projectId);
  const me = useCurrentUser().user;
  const memory = useBrainMemory(projectId, me?.id ?? null);
  const [read, setRead] = useState<ProjectNeeds | null>(null);
  const [projectOff, setProjectOff] = useState(false);
  const [why, setWhy] = useState(false);
  const { state: guidance } = useGuidance(projectId, projectOff);

  useEffect(() => {
    let alive = true;
    fetchBrainInput(projectId, {
      viewer: { userId: me?.id ?? null, isOwner, role: me?.role ?? null },
    }, { shared: true })
      .then((assembly) => {
        if (!alive || !assembly) return;
        // The project's guidance switch rides on the assembly's own read of the row; unread, it is the default: on.
        setProjectOff((assembly.project?.settings as ProjectSettings | null | undefined)?.guidanceOff === true);
        setRead(projectNeeds(assembly.scenes, assembly.input));
      })
      .catch(() => { /* a failed read is silence, not a false alarm */ });
    return () => { alive = false; };
  }, [projectId, isOwner, me?.id, me?.role]);

  if (!read || caps.loading) return null;
  // My memory rides on the ranking: a need I dismissed never becomes the line.
  const rec = recommend(read.needs, { capabilities: caps.caps, isOwner }, { dismissed: memory.dismissed, guidance });
  if (rec.quiet) return null;
  const top = rec.items[0];

  return (
    <p style={{ margin: '7px 0 0', fontSize: 12.5, lineHeight: 1.45, display: 'flex', alignItems: 'baseline', gap: 7 }}>
      <span aria-hidden style={{ width: 7, height: 7, borderRadius: 9999, background: 'var(--warn)', flex: 'none', alignSelf: 'center' }} />
      <span style={{ minWidth: 0 }}>
        <Link href={placeHref(top.place, projectId)} style={{ color: 'var(--fg-muted)', textDecoration: 'underline', textUnderlineOffset: 3 }}>
          {top.detail}
        </Link>
        {rec.items.length > 1 && <span style={{ color: 'var(--fg-dim)' }}> · +{rec.items.length - 1} more</span>}
        <button
          type="button"
          onClick={() => setWhy((v) => !v)}
          aria-expanded={why}
          style={{ marginLeft: 8, background: 'none', border: 0, padding: 0, color: 'var(--fg-dim)', fontSize: 12, textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}
        >
          Why this?
        </button>
        {why && <WhyThis need={top} isOwner={isOwner} />}
      </span>
    </p>
  );
}

/** Mounts only when asked, so the capability catalogue loads on demand. */
function WhyThis({ need, isOwner }: { need: ProjectNeed; isOwner: boolean }) {
  const label = useCapabilityLabel(need.capability ?? '');
  const w = whyNeed(need, { isOwner }, label);
  return (
    <span data-testid="brain-why" style={{ display: 'block', marginTop: 4, color: 'var(--fg-dim)' }}>
      {w.read && <>Read {w.read}. </>}{w.found}. {w.rank} {w.audience}
    </span>
  );
}
