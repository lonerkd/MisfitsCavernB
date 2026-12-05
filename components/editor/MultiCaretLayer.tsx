'use client';

// The extra carets and selections of multi-caret editing (`useMultiCursor`), drawn over the script. A copy of the text
// box's text laid out exactly as the box lays it out (same font, padding, width and wrapping), with the text itself
// invisible: only the selections' tint and the carets show, so they land on the very letters the box shows. It follows
// the box's scroll and never takes a click.

import React, { useEffect, useState, type RefObject } from 'react';
import type { Range } from '@/lib/scriptos/multicursor';

const COPY = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textTransform', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'tabSize', 'wordSpacing'] as const;

export function MultiCaretLayer({ textareaRef, text, ranges, accent = 'var(--accent)' }: {
  textareaRef: RefObject<HTMLTextAreaElement | null>; text: string; ranges: Range[]; accent?: string;
}) {
  const [box, setBox] = useState<{ style: React.CSSProperties; scroll: number } | null>(null);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const read = () => {
      const cs = window.getComputedStyle(ta);
      const style: React.CSSProperties = {};
      for (const k of COPY) (style as Record<string, string>)[k] = cs[k];
      style.width = ta.clientWidth;
      setBox({ style, scroll: ta.scrollTop });
    };
    read();
    const onScroll = () => setBox((b) => (b ? { ...b, scroll: ta.scrollTop } : b));
    ta.addEventListener('scroll', onScroll);
    const ro = new ResizeObserver(read);
    ro.observe(ta);
    return () => { ta.removeEventListener('scroll', onScroll); ro.disconnect(); };
  }, [textareaRef]);

  if (!box || ranges.length < 2) return null;

  // The text cut at every range edge: plain runs, selected runs, and a caret mark at each head.
  const parts: React.ReactNode[] = [];
  let at = 0;
  ranges.forEach((r, i) => {
    const a = Math.min(r.anchor, r.head);
    const b = Math.max(r.anchor, r.head);
    const caretFirst = r.head === a;
    parts.push(<span key={`t${i}`}>{text.slice(at, a)}</span>);
    if (caretFirst) parts.push(<span key={`c${i}`} data-caret style={{ borderLeft: `2px solid ${accent}`, marginLeft: -1, marginRight: -1 }} />);
    if (b > a) parts.push(<mark key={`s${i}`} style={{ background: `color-mix(in srgb, ${accent} 28%, transparent)`, color: 'transparent', borderRadius: 4 }}>{text.slice(a, b)}</mark>);
    if (!caretFirst) parts.push(<span key={`c${i}`} data-caret style={{ borderLeft: `2px solid ${accent}`, marginLeft: -1, marginRight: -1 }} />);
    at = b;
  });
  parts.push(<span key="end">{text.slice(at)}</span>);

  return (
    <div aria-hidden data-testid="multi-carets" style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 2 }}>
      <div style={{ ...box.style, position: 'absolute', top: 0, left: 0, transform: `translateY(${-box.scroll}px)`, whiteSpace: 'pre-wrap', overflowWrap: 'break-word', color: 'transparent', boxSizing: 'border-box' }}>
        {parts}{'​'}
      </div>
    </div>
  );
}
