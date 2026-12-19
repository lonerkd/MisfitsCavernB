'use client';

import React, { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { FoundPlace } from '@/lib/google/places';
import s from '../studio.module.css';

/**
 * Search a place by name or address (Google Places, through the suite's own route) and pick one. Searches on Enter
 * or the button, never per keystroke, so each search is one the person asked for. The pick fills the pin and the
 * address; nothing is saved until a result is chosen.
 */
export function PlaceSearch({ name, onPick }: { name: string; onPick: (p: FoundPlace) => void }) {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<FoundPlace[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const listId = useId();

  const search = async () => {
    const query = q.trim();
    if (query.length < 2 || busy) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/google/places?q=${encodeURIComponent(query)}`, { cache: 'no-store' });
      const body = (await res.json().catch(() => ({}))) as { places?: FoundPlace[]; error?: string };
      if (!res.ok) { setFound(null); setError(body.error || 'Place search failed. Try again.'); return; }
      setFound(body.places ?? []);
    } catch {
      setFound(null); setError('Place search failed. Check your connection and try again.');
    } finally { setBusy(false); }
  };

  return (
    <div className={s.stack} style={{ gap: 6 }}>
      <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Input size="sm" aria-label="Search a place or address" value={q} maxLength={200} autoComplete="off" placeholder="Search a place or address"
          style={{ flex: '1 1 240px' }} aria-controls={found ? listId : undefined}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void search(); } }} />
        <Button variant="quiet" size="sm" onClick={() => void search()} disabled={busy || q.trim().length < 2} isLoading={busy}>
          Search<span className="sr-only"> a place for {name}</span>
        </Button>
      </div>
      {error && <p role="alert" className={s.hint} style={{ margin: 0, color: 'var(--danger)' }}>{error}</p>}
      {found && (found.length === 0
        ? <p role="status" className={s.hint} style={{ margin: 0 }}>No places found. Try other words, or paste coordinates.</p>
        : (
          <ul id={listId} aria-label={`Places for ${name}`} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {found.map((p) => (
              <li key={p.id}>
                <Button variant="ghost" size="sm" fullWidth style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                  onClick={() => { setFound(null); setQ(''); onPick(p); }}>
                  <span style={{ color: 'var(--fg)' }}>{p.name}</span>{p.address && p.address !== p.name ? <span className={s.hint}> · {p.address}</span> : null}
                </Button>
              </li>
            ))}
          </ul>
        ))}
      <p className={s.hint} style={{ margin: 0 }}>Results from Google Maps</p>
    </div>
  );
}
