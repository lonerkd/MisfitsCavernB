'use client';

// "Why this?" for a need the brain surfaces (Project OS slice 2): one sentence set read off the need and its rule
// (lib/brain/why). Shared by Home's line, the hub's cavern and the island, so every surface says the same thing.
// The capability catalogue loads only when the panel is opened.

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import type { ProjectNeed } from '@/lib/brain/needs';
import { whyNeed } from '@/lib/brain/why';
import { useCapabilityLabel } from '@/lib/roles/capabilities';

/** Mounts only when asked, so the capability catalogue loads on demand. */
export function WhyThis({ need, isOwner }: { need: ProjectNeed; isOwner: boolean }) {
  const label = useCapabilityLabel(need.capability ?? '');
  const w = whyNeed(need, { isOwner }, label);
  return (
    <span data-testid="brain-why" style={{ display: 'block', marginTop: 4, color: 'var(--fg-dim)' }}>
      {w.read && <>Read {w.read}. </>}{w.found}. {w.rank} {w.audience}
    </span>
  );
}

/** A "Why this?" button that opens its answer in place. */
export function WhyThisToggle({ need, isOwner }: { need: ProjectNeed; isOwner: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>Why this?</Button>
      {open && <WhyThis need={need} isOwner={isOwner} />}
    </>
  );
}
