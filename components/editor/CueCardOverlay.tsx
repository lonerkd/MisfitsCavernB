'use client';

import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { cueCardLabel, type CueCard } from '@/lib/film/cue';
import { Button } from '@/components/ui/Button';

const MIN_WIDTH = 720;

/**
 * What the film knows about the character whose cue the caret is on, in the
 * script's right margin beside that line: who plays them, their look in this
 * scene, how much they speak, with two verbs (open their Bible profile, jump
 * to their first line). On a phone the margin card becomes a slim frosted
 * strip at the top of the writing surface — same facts, same verbs, never
 * over the caret line. Positions come from the highlight layer, as for the
 * gutter and the cut-note markers.
 */
export function CueCardOverlay({ card, line, onOpenBible, onFirstLine, highlightRef, textareaRef, lineCount }: {
  card: CueCard | null;
  line: number;
  onOpenBible: (name: string) => void;
  onFirstLine: (name: string) => void;
  highlightRef: React.RefObject<HTMLDivElement | null>;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  /** Re-measure when lines are added/removed or the surface resizes — not on every keystroke's layout read. */
  lineCount: number;
}) {
  const [top, setTop] = useState<number | null>(null);
  const [scroll, setScroll] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const measure = useCallback(() => {
    const layer = highlightRef.current;
    if (!layer) return;
    const el = layer.children[line] as HTMLElement | undefined;
    setTop(el ? el.offsetTop : null);
    setSize({ width: layer.clientWidth, height: layer.clientHeight });
  }, [highlightRef, line]);

  useLayoutEffect(() => { measure(); }, [measure, lineCount, card]);
  useEffect(() => {
    const ta = textareaRef.current;
    const layer = highlightRef.current;
    if (!ta || !layer) return;
    const onScroll = () => setScroll(ta.scrollTop);
    onScroll();
    ta.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(() => measure());
    ro.observe(layer);
    return () => { ta.removeEventListener('scroll', onScroll); ro.disconnect(); };
  }, [textareaRef, highlightRef, measure]);

  if (!card || top == null) return null;
  const verbs = (
    <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
      <Button type="button" variant="ghost" size="sm" aria-label={`Open ${card.name} in the Character Bible`}
        onMouseDown={(e) => e.preventDefault()} onClick={() => onOpenBible(card.name)}
        style={{ padding: 0, height: 'auto', minHeight: 24, color: 'var(--violet)', fontSize: 11, textDecoration: 'underline', pointerEvents: 'auto' }}>Bible</Button>
      <Button type="button" variant="ghost" size="sm" aria-label={`Jump to ${card.name}'s first line`}
        onMouseDown={(e) => e.preventDefault()} onClick={() => onFirstLine(card.name)}
        style={{ padding: 0, height: 'auto', minHeight: 24, color: 'var(--violet)', fontSize: 11, textDecoration: 'underline', pointerEvents: 'auto' }}>First line</Button>
    </div>
  );
  const facts = (
    <>
      <div style={{ color: 'var(--fg)', fontWeight: 600 }}>{card.name}</div>
      <div>{card.actor ? `Played by ${card.actor}` : 'Not cast yet'}</div>
      <div>{card.look ? `Look: ${card.look}` : 'No look for this scene'}</div>
      {(card.speeches != null || card.scenes != null) && (
        <div style={{ color: 'var(--fg-dim)' }}>
          {[card.speeches != null ? `${card.speeches} ${card.speeches === 1 ? 'speech' : 'speeches'}` : '', card.scenes != null ? `${card.scenes} ${card.scenes === 1 ? 'scene' : 'scenes'}` : ''].filter(Boolean).join(' · ')}
        </div>
      )}
    </>
  );
  // Phone form: a slim frosted strip pinned to the top of the surface.
  if (size.width && size.width < MIN_WIDTH) {
    return (
      <div style={{ position: 'absolute', top: 6, left: 8, right: 8, zIndex: 5, pointerEvents: 'none' }}>
        <div role="note" aria-label={cueCardLabel(card)}
          style={{
            padding: '6px 10px', borderRadius: 14, backdropFilter: 'var(--blur-md)', WebkitBackdropFilter: 'var(--blur-md)',
            background: 'color-mix(in srgb, var(--surface) 72%, transparent)', border: '1px solid rgba(var(--ink-rgb), 0.12)',
            fontFamily: 'var(--ui, inherit)', fontSize: 11, lineHeight: 1.4, color: 'var(--fg-muted)',
            display: 'flex', gap: 12, alignItems: 'flex-start', justifyContent: 'space-between',
          }}>
          <div>{facts}</div>
          {verbs}
        </div>
      </div>
    );
  }
  const y = top - scroll;
  if (y < -60 || (size.height && y > size.height)) return null;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 5 }}>
      <div role="note" aria-label={cueCardLabel(card)}
        style={{
          position: 'absolute', right: 10, top: y - 4, width: 190, padding: '8px 10px', borderRadius: 8,
          background: 'var(--surface)', border: '1px solid rgba(var(--ink-rgb), 0.12)', boxShadow: '0 8px 24px rgba(var(--scrim-rgb), 0.35)',
          fontFamily: 'var(--ui, inherit)', fontSize: 11, lineHeight: 1.4, color: 'var(--fg-muted)',
        }}>
        {facts}
        {verbs}
      </div>
    </div>
  );
}
