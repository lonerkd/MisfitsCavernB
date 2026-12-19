'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import type { PlaceAbout as About } from '@/lib/places/about';
import s from '../studio.module.css';

/**
 * Photos and details for a placed location, from open data (Wikimedia Commons, OpenStreetMap, Wikidata), loaded only
 * when asked for. Photos are taken near the spot, not always of the place itself, and each one carries its author and
 * licence with a link to its page.
 */
export function PlaceAbout({ name, latitude, longitude }: { name: string; latitude: number; longitude: number }) {
  const [about, setAbout] = useState<About | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/places/about?lat=${latitude}&lng=${longitude}`, { cache: 'no-store' });
      const body = (await res.json().catch(() => ({}))) as About & { error?: string };
      if (!res.ok) { setError(body.error || 'Couldn’t load details. Try again.'); return; }
      setAbout(body);
    } catch {
      setError('Couldn’t load details. Check your connection and try again.');
    } finally { setBusy(false); }
  };

  if (!about) {
    return (
      <div className={s.stack} style={{ gap: 6 }}>
        <div><Button variant="quiet" size="sm" onClick={() => void load()} isLoading={busy} disabled={busy}>Photos and details nearby<span className="sr-only"> for {name}</span></Button></div>
        {error && <p role="alert" className={s.hint} style={{ margin: 0, color: 'var(--danger)' }}>{error}</p>}
      </div>
    );
  }

  const facts = [about.hours && `Hours: ${about.hours}`, about.phone && `Phone: ${about.phone}`].filter(Boolean) as string[];
  const empty = !about.photos.length && !facts.length && !about.website && !about.description;
  return (
    <section aria-label={`About ${name}`} className={s.stack} style={{ gap: 8 }}>
      {about.description && <p className={s.hint} style={{ margin: 0, color: 'var(--fg)' }}>{about.description}</p>}
      {facts.map((f) => <p key={f} className={s.hint} style={{ margin: 0 }}>{f}</p>)}
      {about.website && <p className={s.hint} style={{ margin: 0 }}><a href={about.website} target="_blank" rel="noopener noreferrer nofollow">Website<span className="sr-only"> of {name} (opens in a new tab)</span></a></p>}
      {about.photos.length > 0 && (
        <ul aria-label={`Photos near ${name}`} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8 }}>
          {about.photos.map((p) => (
            <li key={p.page} className={s.stack} style={{ gap: 4 }}>
              <a href={p.page} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- Wikimedia Commons thumbnails, already sized by Commons */}
                <img src={p.thumb} alt={`Photo near ${name} by ${p.credit}`} loading="lazy" referrerPolicy="no-referrer"
                  style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 8, display: 'block' }} />
                <span className="sr-only"> (opens its page on Wikimedia Commons in a new tab)</span>
              </a>
              <span className={s.hint}>{p.credit} · {p.license}</span>
            </li>
          ))}
        </ul>
      )}
      {empty && <p role="status" className={s.hint} style={{ margin: 0 }}>Open data has nothing on this spot yet. Your scout photos and notes are the record.</p>}
      <p className={s.hint} style={{ margin: 0 }}>
        Photos near the spot from <a href="https://commons.wikimedia.org/" target="_blank" rel="noopener noreferrer">Wikimedia Commons<span className="sr-only"> (opens in a new tab)</span></a>, not always of this place. Details © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors<span className="sr-only"> (opens in a new tab)</span></a> and Wikidata.
      </p>
    </section>
  );
}
