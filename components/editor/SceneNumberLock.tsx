'use client';

// Lock or unlock the script's scene numbers (wishlist 4.9, `lib/scriptos/scene-numbers.ts`). Locking writes each
// heading's number into it, so a scene added later takes a letter (12A) and no other scene's number moves: what a
// production needs once the schedule and call sheets point at scene numbers. Unlocking takes them out and asks first,
// because every number after an added scene changes.

import React, { useMemo } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { useConfirm } from '@/components/ui/Confirm';
import type { ScriptLine } from '@/lib/scriptos/types';
import { parseScript } from '@/lib/scriptos/parser';
import { lockSceneNumbers, numbersLocked, sceneNumbers, unlockSceneNumbers } from '@/lib/scriptos/scene-numbers';

export function SceneNumberLock({ content, lines, apply, toast }: {
  content: string;
  lines: ScriptLine[];
  /** Puts the new text in the script as one undo step. */
  apply: (text: string) => void;
  toast: (msg: string, kind?: 'success' | 'error' | 'info') => void;
}) {
  const confirm = useConfirm();
  const locked = useMemo(() => numbersLocked(lines), [lines]);
  const added = useMemo(() => {
    if (!locked) return 0;
    let n = 0;
    for (const [, num] of sceneNumbers(lines)) if (/[A-Z]$/i.test(num) || /^[A-Z]\d/i.test(num)) n++;
    return n;
  }, [locked, lines]);
  const scenes = useMemo(() => lines.filter((l) => l.type === 'slug').length, [lines]);

  const lock = () => {
    if (!scenes) { toast('There are no scenes to number yet.', 'info'); return; }
    // Parsed afresh: the editor's own parse can trail the text by a frame, and a number must land on its heading.
    apply(lockSceneNumbers(content, parseScript(content).lines));
    toast(locked ? 'The added scenes keep their numbers now.' : `Scene numbers locked: ${scenes} ${scenes === 1 ? 'scene' : 'scenes'}. A scene added now takes a letter, like 12A.`, 'success');
  };

  const unlock = async () => {
    const ok = await confirm({
      title: 'Unlock scene numbers?',
      message: 'The scenes count 1, 2, 3 again, so every number after an added scene changes. Schedules and call sheets that use the old numbers will not match.',
      confirmLabel: 'Unlock',
    });
    if (!ok) return;
    apply(unlockSceneNumbers(content, parseScript(content).lines));
    toast('Scene numbers unlocked.', 'success');
  };

  return (
    <div role="group" aria-label="Scene number lock" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ fontSize: 11, color: 'var(--fg-dim)', lineHeight: 1.5 }}>
        {locked
          ? `Numbers are locked.${added ? ` ${added} added ${added === 1 ? 'scene has' : 'scenes have'} a letter.` : ''}`
          : 'Lock the numbers once the script goes to production, so added scenes take a letter.'}
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        <button type="button" onClick={lock} style={BTN}>
          <Lock size={12} aria-hidden /> {locked ? 'Fix added scenes’ numbers' : 'Lock scene numbers'}
        </button>
        {locked && (
          <button type="button" onClick={unlock} style={BTN}>
            <Unlock size={12} aria-hidden /> Unlock
          </button>
        )}
      </div>
    </div>
  );
}

const BTN: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 8, fontSize: 11,
  background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid rgba(var(--ink-rgb), 0.1)', color: 'var(--fg)', cursor: 'pointer',
};
