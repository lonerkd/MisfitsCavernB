'use client';

// The face of a thing on the canvas: what kind of thing it is, its name, and a row of actions under it. The same face
// shows any scene, character, place, day, task, document, note or project item (a track, a guest, a level), and a
// person on the project. Opening it (double-click, or Open) shows the full card (components/film/EntityCard.tsx).
// `actions` is the slot other tools add to (Branch from here; the "Stuck?" help of workstream G).

import React from 'react';
import { User } from 'lucide-react';

export function ThingCard({ kind, label, actions, highlight }: {
  /** What it is, as a person reads it ("Character", "Track"). */
  kind: string;
  label: string;
  actions?: React.ReactNode;
  /** The label with a search's words marked, when a search is on. */
  highlight?: React.ReactNode;
}) {
  return (
    <div style={{ padding: '6px 8px', display: 'grid', gap: 2 }}>
      <span style={{ fontSize: 'var(--text-2xs)', letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--accent)', fontWeight: 600 }}>{kind}</span>
      <span style={{ fontSize: 13, color: 'var(--fg-strong)', overflowWrap: 'anywhere', lineHeight: 1.3 }}>{highlight ?? label}</span>
      {actions && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }} onPointerDown={(e) => e.stopPropagation()}>{actions}</div>}
    </div>
  );
}

export function PersonCard({ name, role, avatar, highlight }: { name: string; role?: string | null; avatar?: string | null; highlight?: React.ReactNode }) {
  return (
    <div style={{ padding: '6px 8px', display: 'flex', gap: 8, alignItems: 'center' }}>
      <span aria-hidden style={{ flex: 'none', width: 28, height: 28, borderRadius: 9999, overflow: 'hidden', background: 'var(--fill)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg-muted)' }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a profile picture from storage or any host */}
        {avatar ? <img src={avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} referrerPolicy="no-referrer" /> : <User aria-hidden style={{ width: 'var(--icon-sm)', height: 'var(--icon-sm)' }} />}
      </span>
      <span style={{ display: 'grid', minWidth: 0 }}>
        <span style={{ fontSize: 13, color: 'var(--fg-strong)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{highlight ?? name}</span>
        {role && <span style={{ fontSize: 11, color: 'var(--fg-muted)' }}>{role}</span>}
      </span>
    </div>
  );
}
