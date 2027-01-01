'use client';

// What the project needs next, on the Studio's own Home, with the reason one press away ("Why this?", the same
// expandable answer Home and the hub give). The island still carries the same needs as jumps; this is where a
// need is read and explained (owner, 2027-01-01: helpers live in the screens, not the island).

import type { BrainControl } from '@/lib/brain';
import { Button } from '@/components/ui/Button';
import { WhyThisToggle } from '@/components/brain/WhyThis';

export function StudioNeeds({ controls, isOwner, onOpen }: { controls: BrainControl[]; isOwner: boolean; onOpen: (c: BrainControl) => void }) {
  const needs = controls.filter((c) => c.need).slice(0, 1);
  if (needs.length === 0) return null;
  return (
    <section aria-label="What the project needs next" data-testid="studio-needs" style={{ display: 'grid', gap: 8, marginBottom: 24 }}>
      {needs.map((c) => (
        <div key={c.id} style={{ display: 'grid', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="quiet" size="sm" onClick={() => onOpen(c)}>{c.label}</Button>
            <WhyThisToggle need={c.need!} isOwner={isOwner} />
            {c.dismiss && <Button variant="ghost" size="sm" onClick={c.dismiss}>Not now</Button>}
          </div>
        </div>
      ))}
    </section>
  );
}
