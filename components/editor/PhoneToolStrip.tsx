'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { ChevronsDown, ChevronsUp, KeyboardOff, MoreHorizontal, PanelRight, Redo2, Search, StickyNote, Undo2, ArrowRightToLine } from 'lucide-react';
import type { LineType } from '@/lib/scriptos/types';
import { Button } from '@/components/ui/Button';

/** The elements a line can be made into from the strip, in the order a scene is written. */
export type StripElement = 'slug' | 'action' | 'character' | 'dialogue' | 'transition';
export const STRIP_ELEMENTS: Array<[StripElement, string]> = [['slug', 'Scene'], ['action', 'Action'], ['character', 'Character'], ['dialogue', 'Dialogue'], ['transition', 'Transition']];

export interface PhoneToolStripProps {
  /** Where the visible area ends, in layout-viewport px (the visual viewport's offset plus its height): the strip's foot sits on it, so it rides the keyboard's top edge however far iOS has panned the page. */
  edge: number;
  /** No keyboard on screen yet (still rising, or a hardware keyboard): the strip rests above the home indicator instead of on the keyboard. */
  resting?: boolean;
  /** Landscape with the keyboard up: about 190 pt is left, so the strip is one short row. */
  compact?: boolean;
  /** The caret line's element, lit in the element row. */
  current?: LineType;
  /** Make the caret's line this element (an empty line starts one). */
  setType: (type: StripElement) => void;
  /** Tab on a desk keyboard: cycle this line's element type (a phone keyboard has no Tab). */
  cycle: (reverse: boolean) => void;
  undo: () => void;
  redo: () => void;
  prevScene: () => void;
  nextScene: () => void;
  find: () => void;
  notes: () => void;
  tools: () => void;
  more: () => void;
  /** Put the keyboard away (the text stays). */
  hideKeyboard: () => void;
  /** A line that rides above the strip (the sync state while the status bar is hidden). */
  above?: ReactNode;
  /** The strip's height whenever it changes, so the page can leave room for it. */
  onHeight?: (px: number) => void;
}

/**
 * What a phone keyboard lacks, on top of it, with nothing to scroll for (owner, Dec 12 2026: the tools sat in one sideways-
 * scrolling row of bare icons, and the strip hid whenever iOS panned the page). Two rows in portrait: first what the line is,
 * in words, the current element lit (tap one to make the line that); then the keys a phone has not got, each with its word
 * under it. Held sideways it is one short row. `pointerdown` is cancelled on every button so the keyboard and the caret stay.
 */
export function PhoneToolStrip(p: PhoneToolStripProps) {
  const held = useRef<{ el: HTMLTextAreaElement | HTMLInputElement; start: number; end: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const { onHeight } = p;
  useEffect(() => {
    const el = box.current;
    if (!el || !onHeight) return;
    const tell = () => onHeight(Math.round(el.getBoundingClientRect().height));
    tell();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(tell);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onHeight]);
  // iOS moves focus on touchstart, before it can be cancelled. So remember the field being written in when a finger lands,
  // and give it back after the tool ran: the keyboard stays up.
  const remember = () => {
    const el = document.activeElement;
    held.current = el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? { el, start: el.selectionStart ?? 0, end: el.selectionEnd ?? 0 } : null;
  };
  const restore = () => {
    const h = held.current; held.current = null;
    if (!h || !h.el.isConnected || document.activeElement === h.el) return;
    h.el.focus({ preventScroll: true });
    try { h.el.setSelectionRange(h.start, h.end); } catch { /* not a text field */ }
  };
  const keep = { onPointerDown: (e: { preventDefault: () => void }) => e.preventDefault(), onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault() };

  const c = !!p.compact;
  const h = c ? 34 : 40;
  const ic = c ? 16 : 18;
  // The caret's line, as one of the strip's elements (a parenthetical belongs to the speech, but is not lit: it has no button).
  const lit: StripElement | null = p.current === 'slug' || p.current === 'action' || p.current === 'character' || p.current === 'dialogue' || p.current === 'transition' ? p.current : null;

  // Every button on the strip: it never takes focus from the script (pointerdown is cancelled), so the keyboard stays up.
  // After the tool runs the field gets its focus back, so the keyboard stays up (not for Done, which puts it away).
  const tap = (id: string, aria: Record<string, string | boolean>, fn: () => void, style: CSSProperties, children: ReactNode) => (
    <Button variant="bare" key={id} type="button" {...aria} {...keep} onClick={() => { fn(); if (id !== 'hide') restore(); else held.current = null; }} style={{ border: 'none', cursor: 'pointer', ...style }}>{children}</Button>
  );

  const elements = (
    <div role="group" aria-label="This line is" style={{ flex: c ? '0 1 auto' : '1 1 auto', display: 'flex', gap: 2, padding: 2, borderRadius: c ? 10 : 12, background: 'rgba(var(--ink-rgb), 0.07)', minWidth: 0 }}>
      {STRIP_ELEMENTS.map(([type, label]) => {
        const on = lit === type;
        return (
          tap(type, { 'aria-pressed': on }, () => p.setType(type), {
            flex: '1 1 auto', minWidth: 0, minHeight: c ? 30 : 36, padding: '0 4px', borderRadius: c ? 8 : 10,
            background: on ? 'var(--accent)' : 'transparent', color: on ? 'var(--on-accent)' : 'var(--fg)',
            fontSize: c ? 12 : 'clamp(11px, 3.3vw, 13px)', fontWeight: on ? 600 : 500, whiteSpace: 'nowrap' }, label)
        );
      })}
    </div>
  );

  // A key: its icon, and in portrait its word under it (the accessible name always holds the word: WCAG 2.5.3).
  const key = (id: string, word: string, label: string, fn: () => void, icon: ReactNode) => (
    tap(id, { 'aria-label': label, title: label }, fn, {
      flex: '1 1 0', minWidth: c ? 34 : 0, minHeight: h, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: 0, borderRadius: 8, background: 'transparent', color: 'var(--fg)' }, <>
      {icon}
      {!c && <span aria-hidden style={{ fontSize: 'var(--text-2xs)', lineHeight: '12px', color: 'var(--fg-muted)', whiteSpace: 'nowrap' }}>{word}</span>}
    </>)
  );
  const sep = (k: string) => <span key={k} aria-hidden style={{ flex: '0 0 1px', alignSelf: 'stretch', margin: c ? '6px 2px' : '8px 1px', background: 'var(--border)' }} />;
  const keys = [
    key('hide', 'Done', 'Done: put the keyboard away', p.hideKeyboard, <KeyboardOff size={ic} />),
    key('undo', 'Undo', 'Undo', p.undo, <Undo2 size={ic} />),
    key('redo', 'Redo', 'Redo', p.redo, <Redo2 size={ic} />),
    sep('s1'),
    key('type', 'Tab', 'Tab: change element type', () => p.cycle(false), <ArrowRightToLine size={ic} />),
    key('prev', 'Prev', 'Previous scene', p.prevScene, <ChevronsUp size={ic} />),
    key('next', 'Next', 'Next scene', p.nextScene, <ChevronsDown size={ic} />),
    sep('s2'),
    key('find', 'Find', 'Find and replace', p.find, <Search size={ic} />),
    // Held sideways the page's own bar is gone while typing, so the strip carries Tools; upright the bar above has it.
    c ? key('tools', 'Tools', 'Tools', p.tools, <PanelRight size={ic} />) : key('notes', 'Notes', 'Notes', p.notes, <StickyNote size={ic} />),
  ];
  // More is pinned beside the row, not inside its scroll: the touch floor (44px a key) makes ten keys wider than a phone, and the
  // row scrolls before More does (e2e/phone-sheet.spec.ts).
  const more = key('more', 'More', 'More', p.more, <MoreHorizontal size={ic} />);

  const bar: CSSProperties = {
    position: 'fixed', left: 0, right: 0, top: p.edge, transform: 'translateY(-100%)', zIndex: 150,
    background: 'var(--surface)', borderTop: '1px solid var(--hairline)',
    paddingBottom: p.resting ? 'var(--mc-safe-bottom)' : 0,
  };
  return (
    <div ref={box} data-testid="phone-writing-bar" style={bar}>
      {p.above}
      <div role="toolbar" aria-label="Writing tools" onTouchStartCapture={remember} onPointerDownCapture={() => { if (!held.current) remember(); }}
        style={{ display: 'flex', flexDirection: c ? 'row' : 'column', alignItems: 'stretch', gap: c ? 6 : 4,
          padding: c ? '3px 12px' : '6px 10px 4px', paddingLeft: 'max(10px, var(--mc-safe-left))', paddingRight: 'max(10px, var(--mc-safe-right))' }}>
        {elements}
        {/* A row that never needs scrolling: every key shares the width. Overflow only as a last resort on the narrowest screens. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: c ? 2 : 0, minWidth: 0 }}>
          <div style={{ flex: '1 1 auto', display: 'flex', alignItems: 'center', gap: c ? 2 : 0, minWidth: 0, overflowX: 'auto' }}>{keys}</div>
          {sep('s3')}
          <div style={{ flex: '0 0 auto', display: 'flex' }}>{more}</div>
        </div>
      </div>
    </div>
  );
}
