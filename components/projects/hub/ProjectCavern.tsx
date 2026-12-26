'use client';

// The project's cavern (Project Brain B3): the brain's needs-read drawn as
// the project's rooms — departments lit where work is flowing, marked
// where a need blocks, dark where the read never reached. It sits above
// the hub's stat sections (owner decision, Nov 26 2026) and does not
// replace them. Every room is a door: to its top need's fix when it is
// marked, to the room's home when it is not. The summary speaks the same
// read — scenes blocked, rooms marked, and the viewer's next-up from the
// ranking as also-open (the one Next slot arbitrates the headline;
// §6.4) — never a second derivation.

import Link from 'next/link';
import { ArrowRight, X } from 'lucide-react';
import type { CavernRoom } from '@/lib/brain/cavern';
import type { ProjectNeed } from '@/lib/brain/needs';
import type { Recommendations } from '@/lib/brain/rank';
import type { BrainSuggestion } from '@/lib/brain/suggest';
import { placeHref } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { WhyThisToggle } from '@/components/brain/WhyThis';

const STATE_WORD: Record<CavernRoom['state'], string> = {
  flowing: 'Flowing',
  blocked: 'Needs work',
  unlit: 'Not read',
};

function RoomChamber({ room, projectId, onDismiss }: { room: CavernRoom; projectId: string; onDismiss?: (need: ProjectNeed) => void }) {
  const target = room.top?.place ?? room.home;
  const blocked = room.state === 'blocked';
  const flowing = room.state === 'flowing';
  const tint = blocked ? 'var(--warn)' : flowing ? 'var(--ok)' : 'var(--fg-dim)';
  return (
    <div style={{ position: 'relative', display: 'flex' }}>
    <Link
      href={placeHref(target, projectId)}
      style={{
        display: 'flex', flexDirection: 'column', gap: 6, minHeight: 96, flex: 1,
        padding: '12px 16px', borderRadius: 14, textDecoration: 'none', color: 'inherit',
        // Room for the dismiss button, so it never sits on the card's words (44px on a touch screen).
        ...(blocked && room.top && onDismiss ? { paddingRight: 48 } : null),
        border: room.state === 'unlit'
          ? '1px dashed var(--border)'
          : `1px solid color-mix(in srgb, ${tint} 45%, transparent)`,
        background: room.state === 'unlit'
          ? 'transparent'
          : `color-mix(in srgb, ${tint} 7%, transparent)`,
        boxShadow: flowing ? `inset 0 0 24px color-mix(in srgb, ${tint} 9%, transparent)` : undefined,
        opacity: room.state === 'unlit' ? 0.6 : 1,
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span aria-hidden style={{
          width: 8, height: 8, borderRadius: 9999, flex: 'none',
          background: tint,
          boxShadow: flowing ? `0 0 8px ${tint}` : undefined,
        }} />
        <span style={{ fontFamily: 'var(--display)', fontSize: 16, fontWeight: 700, letterSpacing: '-0.01em' }}>{room.label}</span>
        <span style={{
          marginLeft: 'auto', fontFamily: 'var(--mono)', fontSize: 11,
          letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: blocked ? 'var(--warn)' : 'var(--fg-dim)',
        }}>
          {blocked ? `${room.needs.length} need${room.needs.length === 1 ? '' : 's'}` : STATE_WORD[room.state]}
        </span>
      </span>
      {blocked && room.top && (
        <span style={{ fontSize: 12.5, lineHeight: 1.45, color: 'var(--fg-muted)' }}>{room.top.detail}</span>
      )}
      {flowing && (
        <span style={{ fontSize: 12.5, lineHeight: 1.45, color: 'var(--fg-dim)' }}>Nothing blocking here.</span>
      )}
      {room.state === 'unlit' && (
        <span style={{ fontSize: 12.5, lineHeight: 1.45, color: 'var(--fg-dim)' }}>The brain has not read this room yet.</span>
      )}
    </Link>
    {blocked && room.top && onDismiss && (
      <IconButton
        label={`Dismiss: ${room.top.detail}`}
        title="Dismiss — the brain stops surfacing this for you"
        onClick={() => onDismiss(room.top!)}
        style={{
          position: 'absolute', right: 4, bottom: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          width: 26, height: 26, borderRadius: 9999, padding: 0, cursor: 'pointer',
          background: 'var(--bg-2)', border: '1px solid var(--border)', color: 'var(--fg-dim)',
        }}
      >
        <X size={12} aria-hidden />
      </IconButton>
    )}
    </div>
  );
}

export function ProjectCavern({ projectId, rooms, next, blockedScenes, accent, onDismiss, hideAlsoOpen, isOwner = false, offers = [], onDismissOffer, setAside = [], onRestore }: {
  projectId: string;
  rooms: CavernRoom[];
  next: Recommendations;
  blockedScenes: number;
  accent: string;
  /**
   * Dismiss a need into the viewer's own memory (Global Brain layer 2):
   * it stops surfacing for them — in the next-up line and on the room's
   * door. The room itself stays marked: the cavern is the project's
   * state, not the viewer's task list. Absent, no dismiss is offered.
   */
  onDismiss?: (need: ProjectNeed) => void;
  /** The Next press above already names the brain's top need as "Also open": say it once (3.83). */
  hideAlsoOpen?: boolean;
  /** The viewer is the project's owner (it words the "Why this?" answer). */
  isOwner?: boolean;
  /** The suggestion lane: offers ranked below the blockers. Acting on one is the person's tap; the lane never writes. */
  offers?: BrainSuggestion[];
  onDismissOffer?: (offer: BrainSuggestion) => void;
  /** What this viewer set aside, so a dismissal can be taken back. */
  setAside?: Array<{ id: string; label: string }>;
  onRestore?: (id: string) => void;
}) {
  const marked = rooms.filter((r) => r.state === 'blocked');
  const top = next.items[0] ?? null;
  const summary = marked.length === 0
    ? 'Every room the brain can read is lit — nothing is blocking this project.'
    : [
        blockedScenes > 0 ? `${blockedScenes} scene${blockedScenes === 1 ? '' : 's'} blocked` : null,
        `${marked.length} room${marked.length === 1 ? '' : 's'} need${marked.length === 1 ? 's' : ''} work`,
      ].filter(Boolean).join(' · ');

  return (
    <section aria-label="The project's cavern" style={{
      position: 'relative', overflow: 'hidden',
      background: 'var(--bg-2)', border: '1px solid var(--border)', borderRadius: 20, padding: '20px 20px',
    }}>
      {/* The room light, oversized past the panel's edges so no scroll or
          resize ever meets a hard seam (the owner's lighting rule). */}
      <div aria-hidden style={{
        position: 'absolute', left: '-12%', right: '-12%', top: '-70%', height: '190%',
        pointerEvents: 'none',
        background: `radial-gradient(ellipse at 50% 0%, color-mix(in srgb, ${accent} 13%, transparent) 0%, transparent 62%)`,
      }} />
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <h2 style={{
            fontFamily: 'var(--mono)', fontSize: 11,
            letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', margin: '0 0 8px',
          }}>
            The project&rsquo;s cavern
          </h2>
          <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.5, color: 'var(--fg-muted)', maxWidth: 640 }}>{summary}</p>
          {top && !hideAlsoOpen && (
            <p style={{ margin: '8px 0 0', fontSize: 14.5, lineHeight: 1.5 }}>
              <span style={{ color: 'var(--fg-dim)' }}>Also open: </span>
              <Link href={placeHref(top.place, projectId)} style={{ color: 'var(--fg-strong)', textDecoration: 'underline', textUnderlineOffset: 3 }}>
                {top.detail}
              </Link>
              {next.items.length > 1 && <span style={{ color: 'var(--fg-dim)' }}> · +{next.items.length - 1} more</span>}
              <ArrowRight size={14} aria-hidden style={{ marginLeft: 6, verticalAlign: '-2px', color: 'var(--fg-dim)' }} />
              <WhyThisToggle need={top} isOwner={isOwner} />
              {onDismiss && (
                <button
                  type="button"
                  aria-label={`Dismiss: ${top.detail}`}
                  title="Dismiss — the brain stops surfacing this for you"
                  onClick={() => onDismiss(top)}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 10, padding: 0,
                    background: 'none', border: 'none', cursor: 'pointer', verticalAlign: 'baseline',
                    fontSize: 12.5, color: 'var(--fg-dim)',
                  }}
                >
                  <X size={12} aria-hidden style={{ alignSelf: 'center' }} />
                  Dismiss
                </button>
              )}
            </p>
          )}
        </div>
        {offers.length > 0 && (
          <div data-testid="brain-offers">
            <h3 style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', margin: '0 0 6px' }}>The brain can also offer</h3>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {offers.map((o) => (
                <li key={o.id} style={{ fontSize: 14, lineHeight: 1.45 }}>
                  <Link href={placeHref(o.place, projectId)} style={{ color: 'var(--fg-strong)', textDecoration: 'underline', textUnderlineOffset: 3 }}>{o.label}</Link>
                  {o.detail && <span style={{ color: 'var(--fg-dim)' }}> — {o.detail}</span>}
                  {onDismissOffer && (
                    <Button variant="ghost" size="sm" aria-label={`Dismiss offer: ${o.label}`} onClick={() => onDismissOffer(o)}>Dismiss</Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {setAside.length > 0 && onRestore && (
          <div data-testid="brain-set-aside">
            <h3 style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', margin: '0 0 6px' }}>You set aside</h3>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {setAside.map((d) => (
                <li key={d.id} style={{ fontSize: 13, color: 'var(--fg-muted)' }}>
                  {d.label}
                  <Button variant="ghost" size="sm" aria-label={`Undo: ${d.label}`} onClick={() => onRestore(d.id)}>Undo</Button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
          {rooms.map((room) => <RoomChamber key={room.domain} room={room} projectId={projectId} onDismiss={onDismiss} />)}
        </div>
      </div>
    </section>
  );
}
