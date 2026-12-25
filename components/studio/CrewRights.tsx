'use client';

import { Button } from '@/components/ui/Button';
import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { CraftPicker } from '@/components/crafts/CraftPicker';
import { useToast } from '@/components/ui/Toast';
import { pushUndo, undoOrigin, UndoRefused } from '@/lib/os/undo';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import {
  addCrewCraft, capabilitySource, groupByArea, loadCapabilityCatalog, removeCrewCraft, setCapabilityOverride,
  type CapabilityCatalog, type CrewTier,
} from '@/lib/roles/capabilities';
import { SkeletonList } from '@/components/ui/Skeleton';

const SOURCE_NOTE: Record<string, string> = {
  craft: 'from their craft',
  granted: 'added by you',
  removed: 'removed by you',
  tier: 'view-only access cannot edit',
};

/**
 * The owner's view of one crew member's rights: the crafts they hold besides their main one, and what each
 * capability comes from, with a switch for each. The database decides; this is the control and the explanation.
 */
export function CrewRights({ projectId, userId, name, tier, primaryCraft, extraCrafts, overrides, currentUserId, onChanged, status }: {
  projectId: string;
  userId: string;
  name: string;
  tier: CrewTier;
  primaryCraft: string | null;
  extraCrafts: string[];
  overrides: Record<string, boolean>;
  currentUserId: string;
  onChanged: () => void;
  /** Their crew row's status: until it is confirmed they hold none of this (the database says so). */
  status?: string | null;
}) {
  const { toast } = useToast();
  const [catalog, setCatalog] = useState<CapabilityCatalog | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogTry, setCatalogTry] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    loadCapabilityCatalog().then((c) => { if (alive) { setCatalog(c); setCatalogError(null); } }).catch((e) => {
      // A failed load says so; a skeleton that never resolves reads as "still loading" forever.
      if (alive) setCatalogError((e as { message?: string } | null)?.message || 'The list of rights could not be loaded.');
    });
    return () => { alive = false; };
  }, [catalogTry]);

  const confirmed = status == null || status === 'confirmed';
  const crafts = [...(primaryCraft ? [primaryCraft] : []), ...extraCrafts];
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); onChanged(); } catch (e) { toast((e as { message?: string } | null)?.message || 'Could not save that', 'error'); } finally { setBusy(false); }
  };

  const removeCraft = (c: string) => {
    const origin = undoOrigin();
    return run(async () => {
      await removeCrewCraft(projectId, userId, c, currentUserId);
      pushUndo(`Removed ${c} from ${name}`, async () => {
        try { await addCrewCraft(projectId, userId, c, currentUserId); }
        catch (e) {
          if ((e as Error).message === 'They already have that craft.') throw new UndoRefused('They have that craft again already.');
          throw e;
        }
        onChanged();
      }, origin);
    });
  };

  return (
    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }} onClick={(e) => e.stopPropagation()}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        {extraCrafts.length > 0 && <span style={{ fontSize: 11, color: 'var(--fg-dim)' }}>Also</span>}
        {extraCrafts.map((c) => (
          <span key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, padding: '3px 4px 3px 8px', borderRadius: 9999, background: 'var(--surface-2)', color: 'var(--fg-strong)' }}>
            {c}
            <Button type="button" disabled={busy} aria-label={`Remove ${c} from ${name}`} onClick={() => void removeCraft(c)}
              variant="ghost" size="sm" style={{ display: 'inline-flex' }}><X size={12} aria-hidden /></Button>
          </span>
        ))}
        <div style={{ minWidth: 180 }}>
          <CraftPicker label={`Add another craft for ${name}`} value={null} placeholder="Add another craft" onChange={(c) => { if (c && !crafts.includes(c)) void run(() => addCrewCraft(projectId, userId, c, currentUserId)); }} />
        </div>
      </div>

      <details>
        <summary style={{ fontSize: 12, color: 'var(--fg-muted)', cursor: 'pointer' }}>{confirmed ? `What ${name} can do` : status === 'declined' ? `What ${name} was offered` : `What ${name} will be able to do`}</summary>
        {!confirmed && (
          <p style={{ fontSize: 12, color: 'var(--warn)', margin: '6px 0 0' }}>
            {status === 'declined' ? 'They declined the invitation, so they can do none of this.' : 'They have not accepted the invitation yet, so they can do none of this until they do.'}
          </p>
        )}
        {!catalog && catalogError ? (
          <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12, color: 'var(--warn)', margin: '8px 0 0' }}>
            What {name} can do didn’t load. {catalogError}
            <Button variant="quiet" size="sm" onClick={() => { setCatalogError(null); setCatalogTry((n) => n + 1); }}>Try again</Button>
          </p>
        ) : !catalog ? <SkeletonList label="Loading what they can do" rows={3} height={32} style={{ marginTop: 8 }} /> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
            {groupByArea(catalog.defs).map((g) => (
              <fieldset key={g.area} style={{ border: 'none', margin: 0, padding: 0 }}>
                <legend style={{ fontSize: 11, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', marginBottom: 4 }}>{g.area}</legend>
                {g.defs.map((d) => {
                  const source = capabilitySource(d, { tier, crafts, overrides }, catalog.templates);
                  const held = source === 'craft' || source === 'granted';
                  const fromCraft = crafts.some((c) => catalog.templates.get(c)?.has(d.key));
                  return (
                    <span key={d.key} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, minHeight: 32, color: source === 'tier' ? 'var(--fg-dim)' : 'var(--fg)' }}>
                      <DiscSwitch compact hideState label={d.label} text={d.label} on={held} disabled={busy || source === 'tier'}
                        onChange={() => {
                          const want = !held;
                          // Back to what the crafts give clears the override; anything else is recorded.
                          void run(() => setCapabilityOverride(projectId, userId, d.key, want === fromCraft ? null : want, currentUserId));
                        }} />
                      {source && <span style={{ fontSize: 11, color: 'var(--fg-dim)' }}>{SOURCE_NOTE[source]}</span>}
                    </span>
                  );
                })}
              </fieldset>
            ))}
          </div>
        )}
      </details>
    </div>
  );
}
