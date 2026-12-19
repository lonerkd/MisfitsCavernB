'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import type { NearPlace } from '@/lib/places/nearest';
import c from './callsheet.module.css';

type Patch = Partial<Record<'hospital_name' | 'hospital_address' | 'hospital_phone' | 'police_phone', string>>;

/**
 * Offers the nearest hospital and police station to the day's location, from OpenStreetMap, for the call sheet's
 * Emergency section. Nothing is filled until a person picks a suggestion, and the sheet says to confirm it by phone,
 * because the map can be out of date and a call sheet is a safety document.
 */
export function NearestHelp({ place, latitude, longitude, onUse }: { place: string; latitude: number; longitude: number; onUse: (patch: Patch) => void }) {
  const [found, setFound] = useState<{ hospital: NearPlace | null; police: NearPlace | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const look = async () => {
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/places/nearest?lat=${latitude}&lng=${longitude}`, { cache: 'no-store' });
      const body = (await res.json().catch(() => ({}))) as { hospital?: NearPlace | null; police?: NearPlace | null; error?: string };
      if (!res.ok) { setError(body.error || 'Couldn’t look that up. Type the details in.'); return; }
      setFound({ hospital: body.hospital ?? null, police: body.police ?? null });
    } catch {
      setError('Couldn’t look that up. Check your connection, or type the details in.');
    } finally { setBusy(false); }
  };

  const line = (p: NearPlace) => [p.name, p.address, p.phone, `${p.km} km`].filter(Boolean).join(' · ');

  return (
    <div className={c.suggest} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
      {!found && <Button variant="quiet" size="sm" onClick={() => void look()} isLoading={busy} disabled={busy}>Find the nearest hospital and police<span className="sr-only"> to {place}</span></Button>}
      {error && <span role="alert">{error}</span>}
      {found && (
        <>
          {found.hospital ? (
            <span>
              Hospital{found.hospital.emergency ? ' with emergency' : ''}: {line(found.hospital)}{' '}
              <Button variant="ghost" size="sm" onClick={() => onUse({ hospital_name: found.hospital!.name, ...(found.hospital!.address ? { hospital_address: found.hospital!.address } : {}), ...(found.hospital!.phone ? { hospital_phone: found.hospital!.phone } : {}) })}>Use this hospital</Button>
            </span>
          ) : <span>No hospital on the map within 25 km of {place}.</span>}
          {found.police ? (
            <span>
              Police: {line(found.police)}{' '}
              <Button variant="ghost" size="sm" onClick={() => onUse({ police_phone: [found.police!.name, found.police!.phone].filter(Boolean).join(' · ') })}>Use this station</Button>
            </span>
          ) : <span>No police station on the map within 25 km of {place}.</span>}
          <span>From OpenStreetMap near {place}. Call to confirm before the day; maps can be out of date.</span>
        </>
      )}
    </div>
  );
}
