'use client';

// A plain map of the places that have coordinates (BACKLOG 4.11): pins to scale, how far each is from the one you measure from,
// and the places still to be placed. Drawn from the places' own coordinates, so no map service and no location leaves the page.
import React, { useId, useMemo, useState } from 'react';
import { ChevronDown, MapPin } from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { kmLabel, placeMap, type MapPlace } from '@/lib/film/locationMap';
import s from '../studio.module.css';

export function LocationsMap({ placed, unplaced, onOpen }: {
  placed: readonly MapPlace[];
  /** Places in the list with no coordinates yet. */
  unplaced: readonly string[];
  onOpen: (name: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState<string | null>(null);
  const layout = useMemo(() => placeMap(placed, from), [placed, from]);
  const base = placed.find((p) => p.name === from)?.name ?? placed[0]?.name ?? '';
  if (placed.length < 2) return null; // one place is nothing to measure against
  const total = placed.length + unplaced.length;

  return (
    <section className={s.panel} style={{ padding: 0 }} aria-label="Map of the places">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={id}
        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
        <MapPin size={14} aria-hidden />
        <span style={{ flex: 1 }}>Map · {placed.length} of {total} place{total === 1 ? '' : 's'} placed</span>
        <ChevronDown size={14} aria-hidden style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 0.2s' }} />
      </button>
      {open && (
        <div id={id} className={s.stack} style={{ gap: 10, padding: '0 12px 12px' }}>
          <label className={s.row} style={{ gap: 8, alignItems: 'center' }}>
            <span className={s.hint}>Measure from</span>
            <Select size="sm" value={base} onChange={(e) => setFrom(e.target.value)} style={{ width: 'auto', maxWidth: '100%' }}>
              {placed.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
            </Select>
          </label>
          <div aria-hidden data-testid="locations-map-canvas"
            style={{ position: 'relative', width: '100%', aspectRatio: String(layout.aspect), borderRadius: 8, border: '1px solid var(--line)', overflow: 'hidden', backgroundImage: 'linear-gradient(rgba(var(--ink-rgb),0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(var(--ink-rgb),0.05) 1px, transparent 1px)', backgroundSize: '10% 20%' }}>
            {layout.pins.map((p, i) => (
              <span key={p.name} style={{ position: 'absolute', left: `${p.x}%`, top: `${p.y}%`, transform: 'translate(-50%, -50%)', display: 'flex', alignItems: 'center', gap: 4, pointerEvents: 'none' }}>
                <span style={{ width: 20, height: 20, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 600, background: p.name === base ? 'var(--accent)' : 'var(--bg)', color: p.name === base ? 'var(--bg)' : 'var(--fg-strong)', border: '1px solid var(--accent)' }}>{i + 1}</span>
              </span>
            ))}
            {layout.scale && (
              <span style={{ position: 'absolute', left: 10, bottom: 8, display: 'flex', flexDirection: 'column', gap: 2, fontSize: 11, color: 'var(--fg-dim, var(--fg))' }}>
                <span style={{ width: `${layout.scale.width}%`, minWidth: 24, height: 0, borderTop: '2px solid currentColor', display: 'block' }} />
                {layout.scale.km} km
              </span>
            )}
          </div>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 2, columnGap: 24, fontSize: 13, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
            {layout.pins.map((p, i) => (
              <li key={p.name}>
                <button type="button" onClick={() => onOpen(p.name)} aria-label={p.name === base ? `${p.name}, where you measure from. Open it` : `${p.name}, ${kmLabel(p.km)} from ${base}. Open it`}
                  style={{ width: '100%', display: 'flex', gap: 8, alignItems: 'baseline', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: '3px 0', textAlign: 'left' }}>
                  <span className={s.hint} style={{ width: 18 }}>{i + 1}</span>
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                  <span className={s.hint}>{p.name === base ? 'start' : kmLabel(p.km)}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className={s.hint} style={{ margin: 0 }}>Straight-line distances; the road is longer.{unplaced.length > 0 ? ` Not placed yet: ${unplaced.join(', ')}. Open one and pick its place to add it.` : ''}</p>
        </div>
      )}
    </section>
  );
}
