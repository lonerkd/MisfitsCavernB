'use client';

// Several carets in the script at once (wishlist 4.7). The text box has one caret of its own; this hook holds the
// others and, while there is more than one, takes the keys that edit or move them (`lib/scriptos/multicursor.ts`).
//
//   Ctrl/⌘ D               select the word, then each next copy of it
//   Ctrl/⌘ Alt ↑ / ↓       a caret on the line above / below
//   Alt + click            a caret where you click
//   Alt + Shift + click    a block from the caret to the click (the same columns on each line)
//   Escape, or a click     back to one caret
//
// The box's own caret stays on the last range, so the screen reader and the browser follow it; the rest are drawn by
// `MultiCaretLayer`. A change that did not come from here (a co-writer's words arriving) carries every caret through it
// (`mapThroughChange`: before stays, after moves by the change's size, inside lands at the end of the replacement, carets
// that meet merge). An undo or any chord this does not handle drops the extra carets first (`onKeyDown`).

import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';
import type React from 'react';
import { addCaretVertical, applyKey, blockSelect, insertAt, mapThroughChange, normalize, selectNext, type Range } from '@/lib/scriptos/multicursor';

interface Opts {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  content: string;
  setContent: (text: string) => void;
  /**
   * After a key, cut, or paste handled here: the new text and where the box's own caret is (the last range's head), or
   * null text when nothing was typed (a move). The editor offers its suggestions from this, as it does after a change in
   * the box itself, which a multi-caret key never makes.
   */
  afterEdit?: (text: string | null, caret: number) => void;
  /** Tab (Shift: backwards) with several carets: the new text and ranges, or null to leave it to the box (which then ends multi-caret mode). */
  onTab?: (text: string, ranges: Range[], reverse: boolean) => { text: string; ranges: Range[] } | null;
}

export interface MultiCursor {
  /** Every range, the box's own last; empty while there is one caret. */
  ranges: Range[];
  active: boolean;
  /** True when the key was taken. */
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => boolean;
  onMouseDown: (e: React.MouseEvent<HTMLTextAreaElement>) => void;
  onMouseUp: (e: React.MouseEvent<HTMLTextAreaElement>) => void;
  onCopy: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  onCut: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  onPaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  clear: () => void;
  /** Put this text and these ranges on screen as one edit (a suggestion accepted at every caret). */
  apply: (text: string, ranges: Range[]) => void;
}

const own = (ta: HTMLTextAreaElement): Range =>
  ta.selectionDirection === 'backward' ? { anchor: ta.selectionEnd, head: ta.selectionStart } : { anchor: ta.selectionStart, head: ta.selectionEnd };

export function useMultiCursor({ textareaRef, content, setContent, afterEdit, onTab }: Opts): MultiCursor {
  const [state, setState] = useState<{ ranges: Range[]; text: string }>({ ranges: [], text: '' });
  // The text changed under them (a co-writer): carry the ranges through that change, and keep the result as the new state
  // (set while rendering, the pattern for state that follows a prop) so the next change is measured from this text.
  const stale = state.ranges.length > 1 && state.text !== content;
  const carried = useMemo(() => (stale ? mapThroughChange(state.text, content, state.ranges) : null), [stale, state, content]);
  if (carried) setState({ ranges: carried.length > 1 ? carried : [], text: content });
  const ranges = useMemo(() => (carried ? (carried.length > 1 ? carried : []) : state.ranges.length > 1 ? state.ranges : []), [carried, state]);
  const active = ranges.length > 1;
  const pending = useRef<{ kind: 'add' | 'block'; before: Range[] } | null>(null);

  /** Show these ranges: the box's caret on the last one (put there after React writes the new text). */
  const show = useCallback((text: string, next: Range[]) => {
    const all = normalize(text, next);
    setState({ ranges: all.length > 1 ? all : [], text });
    const last = all[all.length - 1];
    const ta = textareaRef.current;
    if (!ta || !last) return;
    const dir0 = last.head < last.anchor ? 'backward' : 'forward';
    // The words are already on screen (a selection, not an edit): select now, so a key pressed before the next frame
    // (Ctrl+D twice in quick succession) reads this selection, not the one before it.
    if (ta.value === text) ta.setSelectionRange(Math.min(last.anchor, last.head), Math.max(last.anchor, last.head), dir0);
    requestAnimationFrame(() => {
      const t = textareaRef.current;
      if (!t) return;
      const dir = last.head < last.anchor ? 'backward' : 'forward';
      t.setSelectionRange(Math.min(last.anchor, last.head), Math.max(last.anchor, last.head), dir);
    });
  }, [textareaRef]);

  const clear = useCallback(() => setState({ ranges: [], text: '' }), []);
  const current = useCallback((ta: HTMLTextAreaElement) => (active ? ranges : [own(ta)]), [active, ranges]);

  const edit = useCallback((text: string, next: Range[]) => {
    if (text !== content) setContent(text);
    show(text, next);
    const last = normalize(text, next).pop();
    afterEdit?.(text !== content ? text : null, last ? last.head : 0);
  }, [afterEdit, content, setContent, show]);

  const onKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>): boolean => {
    const ta = e.currentTarget;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      show(content, selectNext(content, current(ta)));
      return true;
    }
    if (mod && e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      show(content, addCaretVertical(content, current(ta), e.key === 'ArrowDown' ? 'down' : 'up'));
      return true;
    }
    if (!active) return false;
    if (e.key === 'Escape') { e.preventDefault(); clear(); return true; }
    if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return true;
    if (e.key === 'Tab' && !mod && !e.altKey) {
      const tabbed = onTab?.(content, ranges, e.shiftKey);
      if (tabbed) { e.preventDefault(); edit(tabbed.text, tabbed.ranges); return true; }
    }
    const out = applyKey(content, ranges, e);
    if (!out) {
      // A chord this does not handle (undo, find, save…): back to one caret, and the key does its usual thing.
      clear();
      return false;
    }
    e.preventDefault();
    edit(out.text, out.ranges);
    return true;
  }, [active, clear, content, current, edit, onTab, ranges, show]);

  const onMouseDown = useCallback((e: React.MouseEvent<HTMLTextAreaElement>) => {
    if (e.altKey) pending.current = { kind: e.shiftKey ? 'block' : 'add', before: current(e.currentTarget) };
    else { pending.current = null; if (active) clear(); }
  }, [active, clear, current]);

  const onMouseUp = useCallback((e: React.MouseEvent<HTMLTextAreaElement>) => {
    const p = pending.current;
    pending.current = null;
    if (!p) return;
    const at = e.currentTarget.selectionEnd;
    if (p.kind === 'add') show(content, [...p.before, { anchor: at, head: at }]);
    else {
      const from = p.before[p.before.length - 1]?.head ?? at;
      show(content, blockSelect(content, from, at));
    }
  }, [content, show]);

  const selected = () => ranges.map((r) => content.slice(Math.min(r.anchor, r.head), Math.max(r.anchor, r.head))).join('\n');
  const onCopy = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (!active) return;
    e.preventDefault();
    e.clipboardData.setData('text/plain', selected());
  };
  const onCut = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (!active) return;
    e.preventDefault();
    e.clipboardData.setData('text/plain', selected());
    const out = insertAt(content, ranges, '');
    edit(out.text, out.ranges);
  };
  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (!active) return;
    e.preventDefault();
    const pasted = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
    // As many lines as carets: one line each (a block copied and pasted back in); otherwise the whole text at each.
    const lines = pasted.split('\n');
    if (lines.length === ranges.length) {
      let text = content;
      let rs = normalize(content, ranges);
      for (let i = rs.length - 1; i >= 0; i--) {
        const r = rs[i];
        const a = Math.min(r.anchor, r.head);
        const b = Math.max(r.anchor, r.head);
        text = text.slice(0, a) + lines[i] + text.slice(b);
        const shift = lines[i].length - (b - a);
        rs = rs.map((x, j) => (j > i ? { anchor: x.anchor + shift, head: x.head + shift } : j === i ? { anchor: a + lines[i].length, head: a + lines[i].length } : x));
      }
      edit(text, rs);
      return;
    }
    const out = insertAt(content, ranges, pasted);
    edit(out.text, out.ranges);
  };

  return { ranges, active, onKeyDown, onMouseDown, onMouseUp, onCopy, onCut, onPaste, clear, apply: edit };
}
