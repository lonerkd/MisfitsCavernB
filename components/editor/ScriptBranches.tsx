'use client';

import { Button } from '@/components/ui/Button';
import { DUR } from '@/lib/ui/motion';

// Branches of a script (wishlist 4.12), in the editor's Script panel: make a branch of the open script, open one, and
// merge — a branch's changes into its script, or the script's changes into the branch. The merge is always into the
// script on screen, as one undo step, and nothing is taken silently:
// every change the other side made is listed to take or leave, and where both sides rewrote the same lines the writer
// picks. "Undo merge" in the panel takes the text and the merge's record back together, and the record follows a bare
// Ctrl/⌘ Z and redo too, so a change that left the screen is offered again. The merge itself is `lib/scriptos/merge.ts`; the rows
// are `lib/scriptos/branches.ts`.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { GitBranch, GitMerge, X } from 'lucide-react';
import { useMediaQuery } from '@/lib/hooks/useMediaQuery';
import { createBranch, markMerged, readBranchFamily, readMergeSides, type BranchFamily, type BranchRef } from '@/lib/scriptos/branches';
import { mergeScripts, resolveMerge, takenFromTheirs, unresolvedClashes, type MergeChoice, type MergeResult } from '@/lib/scriptos/merge';
import { ChunkCard } from './MergeChunks';

const BTN: React.CSSProperties = { fontSize: 11, background: 'transparent', border: '1px solid var(--line)', borderRadius: 4, padding: '4px 8px', color: 'var(--fg-muted)', cursor: 'pointer', minHeight: 28 };
const BIG: React.CSSProperties = { fontSize: 12, background: 'color-mix(in srgb, var(--fg) 6%, transparent)', border: '1px solid rgba(var(--ink-rgb), 0.14)', borderRadius: 8, padding: '6px 12px', color: 'var(--fg-strong)', cursor: 'pointer', minHeight: 32 };
const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

type Toast = (msg: string, kind?: 'success' | 'error' | 'info') => void;

interface Props {
  script: { id: string; title: string; project_id?: string | null } | null;
  /** The words on screen: what a new branch starts from, and "mine" in a merge. */
  content: string;
  /** Put merged words on screen through the editor's edit path, as one undo step. */
  onApply: (text: string) => void;
  onOpen: (id: string) => void;
  toast: Toast;
}

/** What a merge changed, so the panel can take it back: the text before it and the branch's base before it. */
export interface LastMerge { scriptId: string; branchId: string; title: string; before: string; merged: string; baseBefore: string; theirs: string }

function MergeDialog({ other, direction, mine, onClose, onApply, onMerged, toast, openId }: {
  other: BranchRef; direction: 'in' | 'from-source'; mine: string; openId: string;
  onClose: () => void; onApply: (text: string) => void; onMerged: (m: LastMerge) => void; toast: Toast;
}) {
  const stacked = useMediaQuery('(max-width: 760px)');
  const [state, setState] = useState<{ kind: 'reading' } | { kind: 'error'; message: string } | { kind: 'ready'; result: MergeResult; theirs: string; base: string; branchId: string }>({ kind: 'reading' });
  const [choices, setChoices] = useState<Map<number, MergeChoice>>(new Map());
  const [applying, setApplying] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  // The words on screen when the dialog opened: "mine" is read once, so typing behind the dialog cannot move the chunks.
  const mineAtOpen = useRef(mine);
  useEffect(() => {
    let live = true;
    readMergeSides(openId, other.id)
      .then(({ theirs, base, branchId }) => { if (live) setState({ kind: 'ready', result: mergeScripts(base, mineAtOpen.current, theirs), theirs, base, branchId }); })
      .catch((e: Error) => { if (live) setState({ kind: 'error', message: e.message }); });
    return () => { live = false; };
  }, [openId, other.id]);
  useEffect(() => { dialogRef.current?.focus(); }, []);

  const result = state.kind === 'ready' ? state.result : null;
  const open = result ? unresolvedClashes(result.chunks, choices) : 0;
  const pick = (idx: number, c: MergeChoice) => setChoices((m) => new Map(m).set(idx, c));
  const pickAll = (c: MergeChoice) => setChoices((m) => {
    const next = new Map(m);
    result?.chunks.forEach((ch, i) => { if (ch.kind === 'clash') next.set(i, c); });
    return next;
  });
  const apply = async () => {
    if (state.kind !== 'ready' || open > 0) return;
    // The chunks were cut from the words on screen when this opened. If they changed since (a co-writer's edit arriving,
    // or typing behind the dialog), merging now would write over those edits: refuse, and say how to go on.
    if (mine !== mineAtOpen.current) {
      toast('The script changed while the merge was open (a co-writer’s edit, or yours). Open Merge again to merge with what is there now.', 'error');
      onClose();
      return;
    }
    setApplying(true);
    const merged = resolveMerge(state.result.chunks, choices, state.result.eol);
    const n = takenFromTheirs(state.result.chunks, choices);
    try {
      // The other side, read again: a co-writer's edit to it while this was open would be missed by this merge and then
      // recorded as common ground, so it would never be offered. Refuse, as for a change on this side.
      const now = await readMergeSides(openId, other.id);
      if (now.theirs !== state.theirs || now.base !== state.base || now.branchId !== state.branchId) {
        toast(`“${other.title}” changed while the merge was open. Open Merge again to merge with what is there now.`, 'error');
        onClose();
        return;
      }
      // The common ground first: if recording it fails, nothing has changed on screen and the merge can be tried again.
      await markMerged(state.branchId, state.theirs);
      onApply(merged);
      onMerged({ scriptId: openId, branchId: state.branchId, title: other.title, before: mineAtOpen.current, merged, baseBefore: state.base, theirs: state.theirs });
      toast(`Merged ${n} change${n === 1 ? '' : 's'} from “${other.title}”. Undo merge, under Branches, takes it back.`, 'success');
      onClose();
    } catch (e) {
      toast(`Could not merge: ${(e as Error).message}. Nothing was changed; try again.`, 'error');
      setApplying(false);
    }
  };

  const heading = direction === 'in' ? `Merge “${other.title}” into this script` : `Bring in changes from “${other.title}”`;
  const changed = result?.chunks.map((c, i) => [c, i] as const).filter(([c]) => c.kind === 'theirs' || c.kind === 'clash') ?? [];
  const ownCount = result ? result.kept : 0;

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 100000, background: 'color-mix(in srgb, var(--bg) 72%, transparent)', display: 'flex', alignItems: stacked ? 'flex-end' : 'center', justifyContent: 'center', padding: stacked ? 'var(--mc-safe-top) 0 0' : 'calc(24px + var(--mc-safe-top)) calc(24px + var(--mc-safe-right)) calc(24px + var(--mc-safe-bottom) + var(--kb, 0px)) calc(24px + var(--mc-safe-left))' }}>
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

        {state.kind === 'reading' && <p role="status" style={{ padding: 24, color: 'var(--fg-muted)', fontSize: 13 }}>Reading both sides…</p>}
        {state.kind === 'error' && <p role="status" style={{ padding: 24, color: 'var(--danger)', fontSize: 13 }}>Could not read “{other.title}”: {state.message}</p>}
        {result && (
          <>
            <div role="status" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', padding: '10px 16px', borderBottom: '1px solid var(--hairline)', fontSize: 12, color: 'var(--fg-muted)', flexShrink: 0 }}>
              {result.upToDate
                ? <span>Nothing to bring in: this script already holds every change from “{other.title}”.</span>
                : <>
                    <span><strong style={{ color: 'var(--fg-strong)' }}>{result.incoming}</strong> change{result.incoming === 1 ? '' : 's'} to take</span>
                    <span><strong style={{ color: result.clashes ? 'var(--warn)' : 'var(--fg-strong)' }}>{result.clashes}</strong> clash{result.clashes === 1 ? '' : 'es'} to pick</span>
                    <span>{ownCount === 1 ? '1 change of your own stays as you wrote it' : `${ownCount} changes of your own stay as you wrote them`}</span>
                  </>}
              {result.clashes > 1 && (
                <span style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}>
                  <button style={BTN} onClick={() => pickAll('ours')}>Keep mine in every clash</button>
                  <button style={BTN} onClick={() => pickAll('theirs')}>Take theirs in every clash</button>
                </span>
              )}
            </div>

            <ol style={{ listStyle: 'none', margin: 0, padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {changed.map(([c, i]) => <ChunkCard key={i} chunk={c} idx={i} choice={choices.get(i)} onPick={pick} stacked={stacked} otherTitle={other.title} />)}
            </ol>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', borderTop: '1px solid rgba(var(--ink-rgb), 0.08)', flexShrink: 0, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, color: open ? 'var(--warn)' : 'var(--fg-muted)', flex: 1 }}>
                {open ? `Pick a side in ${open} clash${open === 1 ? '' : 'es'} to merge.` : result.upToDate ? '' : 'The merged text replaces what is on screen; Undo merge, under Branches, takes it back.'}
              </span>
              <button style={BIG} onClick={onClose}>Cancel</button>
              {!result.upToDate && (
                <button onClick={apply} disabled={open > 0 || applying} style={{ ...BIG, background: 'var(--accent)', color: 'var(--on-accent)', border: 'none', fontWeight: 600, opacity: open > 0 || applying ? 0.5 : 1 }}>
                  {applying ? 'Merging…' : 'Merge'}
                </button>
              )}
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}

/** "<title> (branch n)" with the first n no listed branch already uses, so two branches never share a name. */
export function nextBranchTitle(title: string, branches: { title: string }[]): string {
  const taken = new Set(branches.map((b) => b.title));
  let n = branches.length + 1;
  for (let k = 1; k <= branches.length + 1; k++) if (!taken.has(`${title} (branch ${k})`)) { n = k; break; }
  return `${title} (branch ${n})`;
}

export function ScriptBranches({ script, content, onApply, onOpen, toast }: Props) {
  // Keyed by the script it was read for, so a script switch never shows the last script's branches.
  const [read, setRead] = useState<{ forId: string; family: BranchFamily } | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [merging, setMerging] = useState<{ other: BranchRef; direction: 'in' | 'from-source' } | null>(null);
  const [lastMerge, setLastMerge] = useState<LastMerge | null>(null);
  const scriptId = script?.id;

  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!scriptId) return;
    let live = true;
    readBranchFamily(scriptId)
      .then((family) => { if (live) { setRead({ forId: scriptId, family }); setFailed(false); } })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [scriptId, tick]);
  const family = read && read.forId === scriptId ? read.family : null;

  const branch = async () => {
    if (!script || busy) return;
    if (!family) { toast(failed ? 'Branches could not be read, so a branch cannot be named yet. Check your connection.' : 'Still reading the branches; try again in a moment.', 'error'); return; }
    setBusy(true);
    try {
      const id = await createBranch(script, content, nextBranchTitle(script.title, family.branches));
      toast('Branch made. It opens now; this script stays as it was.', 'success');
      onOpen(id);
    } catch (e) {
      toast(`Could not make a branch: ${(e as Error).message}`, 'error');
    } finally { setBusy(false); }
  };

  const items = useMemo(() => family?.branches ?? [], [family]);
  // The record follows the words: back to the text before the merge (Ctrl/⌘ Z) and the branch's changes are not merged
  // after all; forward to the merged text again (redo) and they are.
  // Nothing is read as an undo until the merged text has been on screen: it may arrive a render after the merge.
  const recorded = useRef<{ merge: LastMerge; base: string } | null>(null);
  useEffect(() => {
    if (!lastMerge || lastMerge.scriptId !== scriptId || lastMerge.before === lastMerge.merged) return;
    if (recorded.current?.merge !== lastMerge) {
      if (content === lastMerge.merged) recorded.current = { merge: lastMerge, base: lastMerge.theirs };
      return;
    }
    const base = content === lastMerge.before ? lastMerge.baseBefore : content === lastMerge.merged ? lastMerge.theirs : null;
    const known = recorded.current.base;
    if (base === null || base === known) return;
    recorded.current = { merge: lastMerge, base };
    markMerged(lastMerge.branchId, base).catch((e: Error) => {
      recorded.current = { merge: lastMerge, base: known };
      toast(`Could not update what was merged from “${lastMerge.title}”: ${e.message}`, 'error');
    });
  }, [content, lastMerge, scriptId, toast]);
  // Undo merge is offered while the words on screen are still exactly what the merge left (any edit since, and taking
  // the text back would also take that edit: then the revisions or Ctrl/⌘ Z are the way back).
  const undoable = lastMerge && script && lastMerge.scriptId === script.id && lastMerge.merged === content ? lastMerge : null;
  const undoMerge = async () => {
    if (!undoable) return;
    try {
      // The branch's base first: if it cannot be reset, the text stays merged and Undo stays offered, so both sides
      // never disagree about what was merged.
      await markMerged(undoable.branchId, undoable.baseBefore);
    } catch (e) {
      toast(`Could not undo the merge: ${(e as Error).message}. Nothing was changed; try again.`, 'error');
      return;
    }
    onApply(undoable.before);
    setLastMerge(null);
    toast(`Merge of “${undoable.title}” taken back.`, 'success');
  };
  if (!script) return null;

  return (
    <div role="group" aria-label="Branches" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <GitBranch size={14} aria-hidden style={{ color: 'var(--fg-muted)' }} />
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg)', flex: 1 }}>Branches</span>
        <button style={{ ...BTN, color: 'var(--fg-strong)' }} onClick={branch} disabled={busy || (!family && !failed)}>{busy ? 'Branching…' : 'Branch this script'}</button>
      </div>
      {undoable && (
        <button style={{ ...BTN, alignSelf: 'flex-start', color: 'var(--fg-strong)' }} onClick={undoMerge}>Undo merge of “{undoable.title}”</button>
      )}
      {failed && <div role="status" style={{ fontSize: 12, color: 'var(--fg-muted)' }}>Branches could not be read. Check your connection.</div>}
      {family?.source && (
        <div style={{ fontSize: 12, color: 'var(--fg-muted)', border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 8, padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span>A branch of <Button onClick={() => onOpen(family.source!.id)} variant="ghost" size="sm">{family.source.title}</Button></span>
          <button style={{ ...BTN, alignSelf: 'flex-start' }} onClick={() => setMerging({ other: family.source!, direction: 'from-source' })}>
            <GitMerge size={12} aria-hidden style={{ verticalAlign: -2, marginRight: 4 }} />Bring in its changes
          </button>
        </div>
      )}
      {family && items.length === 0 && !family.source && (
        <div style={{ fontSize: 12, color: 'var(--fg-muted)', fontStyle: 'italic' }}>No branches. A branch is a copy to try a pass on; merge it back when it works.</div>
      )}
      {items.map((b) => (
        <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 6, border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 8, padding: '8px 10px' }}>
          <span style={{ flex: 1, minWidth: 0, fontSize: 12, color: 'var(--fg)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={b.title}>{b.title}</span>
          <span style={{ fontSize: 11, color: 'var(--fg-dim)' }}>{when(b.updatedAt)}</span>
          <button style={BTN} onClick={() => onOpen(b.id)}>Open</button>
          <button style={BTN} onClick={() => setMerging({ other: b, direction: 'in' })} aria-label={`Merge ${b.title} into this script`}>Merge</button>
        </div>
      ))}
      {merging && (
        <MergeDialog other={merging.other} direction={merging.direction} mine={content} openId={script.id} toast={toast} onApply={onApply} onMerged={setLastMerge}
          onClose={() => { setMerging(null); setTick((t) => t + 1); }} />
      )}
    </div>
  );
}
