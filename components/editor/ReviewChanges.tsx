'use client';

import { DUR } from '@/lib/ui/motion';

// Compare's review mode (wishlist 4.12): take changes from another version into the draft one at a time. The other version
// is a locked revision or another script of the project; each stretch where it differs from the draft is a card to take
// or leave, and nothing is taken until the writer ticks it (an older revision differs everywhere the draft moved on, so
// taking by default would undo the writer's own work). The taken changes land on screen as one edit, so Ctrl/⌘ Z takes
// them back. It reuses the branch merge (`lib/scriptos/merge.ts`) with the draft as its own ancestor: every difference is
// then a change only the other side made, and none can clash.

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useMediaQuery } from '@/lib/hooks/useMediaQuery';
import { mergeScripts, resolveMerge, takenFromTheirs, type MergeChoice } from '@/lib/scriptos/merge';
import { ChunkCard, CHUNK_BTN } from './MergeChunks';

const BIG: React.CSSProperties = { fontSize: 12, background: 'color-mix(in srgb, var(--fg) 6%, transparent)', border: '1px solid rgba(var(--ink-rgb), 0.14)', borderRadius: 8, padding: '6px 12px', color: 'var(--fg-strong)', cursor: 'pointer', minHeight: 32 };

type Toast = (msg: string, kind?: 'success' | 'error' | 'info') => void;

/** Every change `other` would make to `draft`, each left out until chosen. */
export function reviewOf(draft: string, other: string) {
  const result = mergeScripts(draft, draft, other);
  const offered = result.chunks.map((c, i) => [c, i] as const).filter(([c]) => c.kind === 'theirs');
  return { result, offered };
}

export function ReviewChanges({ draft, otherTitle, otherText, onApply, onClose, toast }: {
  /** The words on screen. */
  draft: string;
  otherTitle: string;
  otherText: string;
  /** Put the reviewed words on screen through the editor's edit path, as one undo step. */
  onApply: (text: string) => void;
  onClose: () => void;
  toast: Toast;
}) {
  const stacked = useMediaQuery('(max-width: 760px)');
  const dialogRef = useRef<HTMLDivElement>(null);
  // The draft as it was when the review opened: the cards are cut from it, so typing behind the dialog cannot move them.
  // Both sides are read once, when the review opens.
  const [draftAtOpen] = useState(draft);
  const [{ result, offered }] = useState(() => reviewOf(draft, otherText));
  const [choices, setChoices] = useState<Map<number, MergeChoice>>(() => new Map(offered.map(([, i]) => [i, 'ours' as MergeChoice])));
  useEffect(() => { dialogRef.current?.focus(); }, []);

  const taken = takenFromTheirs(result.chunks, choices);
  const pick = (idx: number, c: MergeChoice) => setChoices((m) => new Map(m).set(idx, c));
  const pickAll = (c: MergeChoice) => setChoices(new Map(offered.map(([, i]) => [i, c])));
  const apply = () => {
    if (!taken) return;
    if (draft !== draftAtOpen) {
      toast('The draft changed while the review was open (a co-writer’s edit, or yours). Open the review again to work from what is there now.', 'error');
      onClose();
      return;
    }
    onApply(resolveMerge(result.chunks, choices, result.eol));
    toast(`Took ${taken} change${taken === 1 ? '' : 's'} from “${otherTitle}” into the draft. Ctrl/⌘ Z takes ${taken === 1 ? 'it' : 'them'} back.`, 'success');
    onClose();
  };

  const heading = `Review “${otherTitle}” into the draft`;
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 100001, background: 'color-mix(in srgb, var(--bg) 72%, transparent)', display: 'flex', alignItems: stacked ? 'flex-end' : 'center', justifyContent: 'center', padding: stacked ? 'var(--mc-safe-top) 0 0' : 'calc(24px + var(--mc-safe-top)) calc(24px + var(--mc-safe-right)) calc(24px + var(--mc-safe-bottom) + var(--kb, 0px)) calc(24px + var(--mc-safe-left))' }}>
      <motion.div
        ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={heading}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
        initial={{ opacity: 0, y: stacked ? 40 : 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.base }}
        onClick={(e) => e.stopPropagation()}
        style={{ background: 'var(--bg-2)', border: '1px solid var(--line)', borderRadius: stacked ? '14px 14px 0 0' : 14, width: '100%', maxWidth: 980, height: stacked ? '94dvh' : 'min(88dvh, 860px)', display: 'flex', flexDirection: 'column', outline: 'none', boxShadow: '0 40px 100px color-mix(in srgb, var(--bg) 90%, transparent)' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '12px 16px', borderBottom: '1px solid rgba(var(--ink-rgb), 0.08)', flexShrink: 0 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontFamily: 'var(--display)', letterSpacing: '-0.02em', color: 'var(--fg)' }}>{heading}</h3>
          <button aria-label="Close" onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--fg-muted)', cursor: 'pointer', padding: 6 }}><X size={16} aria-hidden /></button>
        </div>

        <div role="status" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', padding: '10px 16px', borderBottom: '1px solid var(--hairline)', fontSize: 12, color: 'var(--fg-muted)', flexShrink: 0 }}>
          {offered.length === 0
            ? <span>Nothing to take: the draft already reads the same as “{otherTitle}”.</span>
            : <span><strong style={{ color: 'var(--fg-strong)' }}>{taken}</strong> of {offered.length} change{offered.length === 1 ? '' : 's'} chosen</span>}
          {offered.length > 1 && (
            <span style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
              <button style={CHUNK_BTN} onClick={() => pickAll('theirs')}>Take every change</button>
              <button style={CHUNK_BTN} onClick={() => pickAll('ours')}>Leave every change</button>
            </span>
          )}
        </div>

        <ol style={{ listStyle: 'none', margin: 0, padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {offered.map(([c, i], n) => <ChunkCard key={i} number={n + 1} baseLabel="In the draft" chunk={c} idx={i} choice={choices.get(i)} onPick={pick} stacked={stacked} otherTitle={otherTitle} />)}
        </ol>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', borderTop: '1px solid rgba(var(--ink-rgb), 0.08)', flexShrink: 0, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--fg-muted)', flex: 1 }}>
            {offered.length ? 'Tick each change to take. The rest of the draft stays as you wrote it.' : ''}
          </span>
          <button style={BIG} onClick={onClose}>Cancel</button>
          {offered.length > 0 && (
            <button onClick={apply} disabled={!taken} style={{ ...BIG, background: 'var(--accent)', color: 'var(--on-accent)', border: 'none', fontWeight: 600, opacity: taken ? 1 : 0.5 }}>
              {taken ? `Take ${taken} change${taken === 1 ? '' : 's'}` : 'Take changes'}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
