'use client';

import { Button } from '@/components/ui/Button';
import { DUR } from '@/lib/ui/motion';

// Compare's review mode (wishlist 4.12): take changes from another version into the draft one at a time. The other version
// is a locked revision or another script of the project; each stretch where it differs from the draft is a card to take
// or leave, and nothing is taken until the writer ticks it (an older revision differs everywhere the draft moved on, so
// taking by default would undo the writer's own work). The taken changes land on screen as one edit, so Ctrl/⌘ Z takes
// them back. It reuses the branch merge (`lib/scriptos/merge.ts`) with the draft as its own ancestor: every difference is
// then a change only the other side made, and none can clash.

import { createPortal } from 'react-dom';
import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useMediaQuery } from '@/lib/hooks/useMediaQuery';
import { mergeScripts, movedBlocks, resolveMerge, takenFromTheirs, type MergeChoice, type MergeChunk } from '@/lib/scriptos/merge';
import { ChunkCard } from './MergeChunks';


type Toast = (msg: string, kind?: 'success' | 'error' | 'info') => void;

/** Every change `other` would make to `draft`, each left out until chosen. */
export function reviewOf(draft: string, other: string) {
  const result = mergeScripts(draft, draft, other);
  // A block the other side moved is cut in one chunk and added in another: one card, taken or left together.
  const moves = movedBlocks(result.chunks);
  const added = new Set(moves.values());
  const offered = result.chunks.map((c, i) => [c, i] as const).filter(([c, i]) => c.kind === 'theirs' && !added.has(i)).map(([c, i]): readonly [MergeChunk, number] => {
    const to = moves.get(i);
    if (to === undefined || c.kind !== 'theirs') return [c, i];
    const dest = result.chunks[to];
    const first = c.base.find((l) => l.trim())?.trim() ?? '';
    return [{ ...c, lines: dest.kind === 'theirs' ? dest.lines : [], scene: `Moved: ${first}` }, i];
  });
  return { result, offered, moves };
}

export function ReviewChanges({ draft, otherTitle, otherText, onApply, onClose, toast, baseTitle }: {
  /** The words on screen: or, with `baseTitle`, the text of the version the changes are taken into. */
  draft: string;
  /** Set when neither side is the draft: the changes are taken into this version and the result is kept as a new branch (`onApply` makes it). */
  baseTitle?: string;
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
  const [{ result, offered, moves }] = useState(() => reviewOf(draft, otherText));
  const [choices, setChoices] = useState<Map<number, MergeChoice>>(() => new Map([...offered.map(([, i]) => i), ...moves.values()].map((i) => [i, 'ours' as MergeChoice])));
  useEffect(() => { dialogRef.current?.focus(); }, []);

  // A move is two chunks (the cut and the new place) with one choice: the partner follows, and it counts once.
  const withPartners = (entries: [number, MergeChoice][]) => entries.flatMap(([i, c]) => (moves.has(i) ? [[i, c], [moves.get(i)!, c]] : [[i, c]]) as [number, MergeChoice][]);
  const movesTaken = [...moves.keys()].filter((i) => choices.get(i) === 'theirs').length;
  const taken = takenFromTheirs(result.chunks, choices) - movesTaken;
  const pick = (idx: number, c: MergeChoice) => setChoices((m) => new Map([...m, ...withPartners([[idx, c]])]));
  const pickAll = (c: MergeChoice) => setChoices(new Map(withPartners(offered.map(([, i]) => [i, c] as [number, MergeChoice]))));
  const apply = () => {
    if (!taken) return;
    if (draft !== draftAtOpen) {
      toast('The draft changed while the review was open (a co-writer’s edit, or yours). Open the review again to work from what is there now.', 'error');
      onClose();
      return;
    }
    onApply(resolveMerge(result.chunks, choices, result.eol));
    // A branch is made and announced by the one that makes it.
    if (!baseTitle) toast(`Took ${taken} change${taken === 1 ? '' : 's'} from “${otherTitle}” into the draft. Ctrl/⌘ Z takes ${taken === 1 ? 'it' : 'them'} back.`, 'success');
    onClose();
  };

  const intoWhat = baseTitle ? `“${baseTitle}”, as a new branch` : 'the draft';
  const baseName = baseTitle ? `In “${baseTitle}”` : 'In the draft';
  const heading = `Review “${otherTitle}” into ${intoWhat}`;
  return createPortal(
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
          <Button aria-label="Close" onClick={onClose} variant="ghost" size="sm"><X size={16} aria-hidden /></Button>
        </div>

        <div role="status" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', padding: '10px 16px', borderBottom: '1px solid var(--hairline)', fontSize: 12, color: 'var(--fg-muted)', flexShrink: 0 }}>
          {offered.length === 0
            ? <span>Nothing to take: {baseTitle ? `“${baseTitle}”` : 'the draft'} already reads the same as “{otherTitle}”.</span>
            : <span><strong style={{ color: 'var(--fg-strong)' }}>{taken}</strong> of {offered.length} change{offered.length === 1 ? '' : 's'} chosen</span>}
          {offered.length > 1 && (
            <span style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
              <Button variant="quiet" size="sm" onClick={() => pickAll('theirs')}>Take every change</Button>
              <Button variant="quiet" size="sm" onClick={() => pickAll('ours')}>Leave every change</Button>
            </span>
          )}
        </div>

        <ol style={{ listStyle: 'none', margin: 0, padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {offered.map(([c, i], n) => <ChunkCard key={i} number={n + 1} baseLabel={baseName} chunk={c} idx={i} choice={choices.get(i)} onPick={pick} stacked={stacked} otherTitle={otherTitle} />)}
        </ol>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', borderTop: '1px solid rgba(var(--ink-rgb), 0.08)', flexShrink: 0, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--fg-muted)', flex: '1 1 220px' }}>
            {offered.length ? (baseTitle ? `Tick each change to take. The rest stays as “${baseTitle}” has it; the result opens as a new branch of this script.` : 'Tick each change to take. The rest of the draft stays as you wrote it.') : ''}
          </span>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          {offered.length > 0 && (
            <Button onClick={apply} disabled={!taken}>
              {taken ? `${baseTitle ? 'Branch with' : 'Take'} ${taken} change${taken === 1 ? '' : 's'}` : baseTitle ? 'Branch with changes' : 'Take changes'}
            </Button>
          )}
        </div>
      </motion.div>
    </div>
  , document.body);
}
