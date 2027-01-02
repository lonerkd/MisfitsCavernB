'use client';

import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { DUR } from '@/lib/ui/motion';

// Compare two versions of the script — any locked revision against another, or against the draft in hand — scene by
// scene (wishlist 4.12). The logic is `lib/scriptos/compare.ts`; this is the reading of it: the numbers, a filter, the
// scenes side by side (stacked, A over B, on a phone), unchanged scenes and lines folded away, next / previous change,
// and the change report through the print kit. Comparing changes nothing, so a person who can only read the script can
// open it; the versions are the ones the editor already loaded for this script. When one side is the draft and the editor
// passes `onTake`, review mode (`ReviewChanges`) takes the other side's changes into the draft one at a time.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { m } from 'framer-motion';
import { ArrowLeftRight, ArrowRight, X } from 'lucide-react';
import { DisclosureChevron } from './DisclosureChevron';
import { useToast } from '@/components/ui/Toast';
import { PrintButton } from '@/components/ui/PrintButton';
import { FilterBar } from '@/components/ui/FilterBar';
import { useMediaQuery } from '@/lib/hooks/useMediaQuery';
import {
  changeRefs, compareShares, collapseRows, compareScripts, compareSpeech, effectiveKind, groupScenes, pageNote,
  type ChangeFilter, type CompareRow, type Comparison, type SceneDiff, type SceneStatus, type Speech, type WordPart,
} from '@/lib/scriptos/compare';
import { readScriptFile } from '@/lib/scriptos/read-file';
import { FileButton } from '@/components/ui/FileButton';
import { compareDoc } from '@/lib/studio/compare-print';
import { ReviewChanges } from './ReviewChanges';
import type { Revision } from '@/lib/scriptos/revisions';

const DRAFT = 'draft';
const OTHER = 'script:';
/** A file opened only to compare against: nothing is imported or saved. */
const FILE = 'file';
type OtherScript = { id: string; title: string; content: string };

const FILTERS: { id: ChangeFilter; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'dialogue', label: 'Dialogue' }, { id: 'action', label: 'Action' }, { id: 'heading', label: 'Scene headings' },
];

// A mark as well as a colour: nothing here is told apart by colour alone.
const STATUS: Record<SceneStatus, { mark: string; label: string; tone: string }> = {
  added: { mark: '+', label: 'Added', tone: 'var(--ok)' },
  removed: { mark: '−', label: 'Cut', tone: 'var(--danger)' },
  changed: { mark: '~', label: 'Changed', tone: 'var(--warn)' },
  moved: { mark: '↕', label: 'Moved', tone: 'var(--info)' },
  same: { mark: '=', label: 'Same', tone: 'var(--fg-dim)' },
};

const tint = (tone: string, pct: number) => `color-mix(in srgb, ${tone} ${pct}%, transparent)`;
const when = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const SR_ONLY: React.CSSProperties = { position: 'absolute', width: 1, height: 1, padding: 0, margin: -2, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 };

/** The words of a changed line: what came out struck through, what went in underlined (a mark, not only a colour). */
function Words({ parts, side }: { parts: WordPart[] | undefined; side: 'left' | 'right' }) {
  if (!parts) return null;
  return (
    <>
      {parts.map((p, i) => (p.changed
        ? <span key={i} style={side === 'left'
            ? { textDecoration: 'line-through', background: tint('var(--danger)', 22), borderRadius: 4 }
            : { textDecoration: 'underline', textUnderlineOffset: 2, background: tint('var(--ok)', 22), borderRadius: 4 }}>{p.text}</span>
        : <span key={i}>{p.text}</span>))}
    </>
  );
}

function Cell({ row, side, kind, label }: { row: CompareRow; side: 'left' | 'right'; kind: CompareRow['kind']; label?: string }) {
  const text = side === 'left' ? row.left : row.right;
  const shifted = row.shifted === true && kind !== 'same';
  const gone = kind === 'removed' && side === 'left' && !shifted;
  const came = kind === 'added' && side === 'right' && !shifted;
  const edited = kind === 'changed';
  const tone = shifted && text ? 'var(--info)' : gone || (edited && side === 'left') ? 'var(--danger)' : came || (edited && side === 'right') ? 'var(--ok)' : null;
  const mark = shifted && text ? '↕' : tone ? (side === 'left' ? '−' : '+') : row.renamed ? '↔' : '';
  const empty = !text && !tone;
  const parts = side === 'left' ? row.leftParts : row.rightParts;
  return (
    <div
      aria-hidden={empty ? true : undefined}
      style={{
        display: 'flex', gap: 6, padding: '2px 8px', minHeight: '1.6em',
        background: tone ? tint(tone, 9) : empty ? tint('var(--fg)', 3) : 'transparent',
        borderLeft: `3px solid ${tone ? tone : 'transparent'}`,
        color: tone || kind === 'same' ? 'var(--fg)' : 'var(--fg-muted)',
      }}
    >
      <span aria-hidden style={{ width: 12, flexShrink: 0, fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--fg-strong)' }}>{mark}</span>
      {label && <span style={SR_ONLY}>{label}{kind === 'same' ? '' : shifted ? ' (moved)' : kind === 'added' ? ' (added)' : kind === 'removed' ? ' (cut)' : ' (changed)'}: </span>}
      <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', flex: 1, minWidth: 0, ...(gone ? { textDecoration: 'line-through' } : {}), ...(row.type === 'character' ? { paddingLeft: '12ch' } : row.type === 'dialogue' ? { paddingLeft: '6ch' } : row.type === 'parenthetical' ? { paddingLeft: '9ch' } : {}) }}>
        {edited && parts ? <Words parts={parts} side={side} /> : (text || ' ')}
      </span>
    </div>
  );
}

function Row({ row, id, filter, stacked, current }: { row: CompareRow; id: string | null; filter: ChangeFilter; stacked: boolean; current: boolean }) {
  const kind = effectiveKind(row, filter);
  const shown: CompareRow['kind'] = row.renamed ? 'same' : kind;
  const ring: React.CSSProperties = current ? { outline: '2px solid var(--accent)', outlineOffset: 1, borderRadius: 4 } : {};
  if (stacked) {
    if (shown === 'same' && !row.renamed) return <div id={id ?? undefined} style={{ ...ring }}><Cell row={row} side="right" kind="same" /></div>;
    return (
      <div id={id ?? undefined} tabIndex={id ? -1 : undefined} style={{ display: 'flex', flexDirection: 'column', gap: 2, margin: '2px 0', ...ring }}>
        {row.left && <Cell row={row} side="left" kind={shown} label="Version A" />}
        {row.right && <Cell row={row} side="right" kind={shown} label="Version B" />}
      </div>
    );
  }
  return (
    <div id={id ?? undefined} tabIndex={id ? -1 : undefined} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, ...ring }}>
      <Cell row={row} side="left" kind={shown} label="Version A" />
      <Cell row={row} side="right" kind={shown} label="Version B" />
    </div>
  );
}

function SceneBlock({ scene, filter, stacked, open, onToggle, expandedGaps, onGap, currentId }: {
  scene: SceneDiff; filter: ChangeFilter; stacked: boolean; open: boolean; onToggle: () => void;
  expandedGaps: Set<string>; onGap: (key: string) => void; currentId: string | null;
}) {
  const tone = STATUS[scene.status];
  const name = scene.heading || 'Before the first scene';
  const items = useMemo(() => collapseRows(scene.rows, filter), [scene.rows, filter]);
  const refs = useMemo(() => {
    // The first row of each run of changed lines carries the id next/previous looks for.
    const firsts = new Set<number>();
    let inRun = false;
    scene.rows.forEach((r, i) => { const k = effectiveKind(r, filter); if (k === 'same') inRun = false; else { if (!inRun) firsts.add(i); inRun = true; } });
    return firsts;
  }, [scene.rows, filter]);
  const sceneId = `cmp-${scene.id}`;
  const wholeScene = scene.status === 'added' || scene.status === 'removed' || scene.status === 'moved';
  return (
    <section aria-label={`${tone.label}: ${name}`} style={{ borderBottom: '1px solid rgba(var(--ink-rgb), 0.07)', padding: '4px 0 8px' }}>
      <Button variant="bare"
        id={sceneId} onClick={onToggle} aria-expanded={open}
        style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', background: 'transparent', border: 'none', padding: '8px 4px', cursor: 'pointer', color: 'var(--fg)', ...(currentId === sceneId ? { outline: '2px solid var(--accent)', outlineOffset: -2, borderRadius: 8 } : {}) }}
      >
        <DisclosureChevron open={open} />
        <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--fg-strong)', background: tint(tone.tone, 18), border: `1px solid ${tint(tone.tone, 55)}`, borderRadius: 9999, padding: '2px 8px', whiteSpace: 'nowrap' }}>
          <span aria-hidden>{tone.mark} </span>{tone.label}{scene.moved && scene.status === 'changed' ? ' · moved' : ''}
        </span>
        <span style={{ fontSize: 13, fontFamily: 'var(--script)', color: 'var(--fg-strong)', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
        {(scene.status === 'moved' || scene.moved) && scene.from !== null && <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--fg-muted)', whiteSpace: 'nowrap' }}>{scene.from} → {scene.to}</span>}
        {pageNote(scene) && <span title="Page the scene starts on (estimated)" style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--fg-muted)', whiteSpace: 'nowrap' }}>{pageNote(scene)}</span>}
        {scene.counts.added > 0 && <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--fg)' }}>+{scene.counts.added}</span>}
        {scene.counts.removed > 0 && <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--fg)' }}>−{scene.counts.removed}</span>}
        {scene.counts.moved > 0 && <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--fg)' }}>↕{scene.counts.moved}</span>}
        {scene.counts.changed > 0 && <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--fg)' }}>~{scene.counts.changed}</span>}
      </Button>
      {open && scene.status === 'moved' && (
        <p style={{ margin: '2px 8px 4px 24px', fontSize: 12, color: 'var(--fg-muted)' }}>
          Scene {scene.from} became scene {scene.to}. Not a word changed.
        </p>
      )}
      {open && scene.status !== 'moved' && (
        <div style={{ fontFamily: 'var(--script)', fontSize: 12, lineHeight: 1.55, margin: '2px 0 0 4px' }}>
          {items.map((it) => {
            if (it.type === 'row') {
              const id = refs.has(it.index) && !wholeScene ? `cmp-${scene.id}-${it.index}` : null;
              return <Row key={it.index} row={scene.rows[it.index]} id={id} filter={filter} stacked={stacked} current={id !== null && id === currentId} />;
            }
            const key = `${scene.id}:${it.from}`;
            if (expandedGaps.has(key)) {
              return scene.rows.slice(it.from, it.from + it.count).map((r, k) => <Row key={`${key}-${k}`} row={r} id={null} filter={filter} stacked={stacked} current={false} />);
            }
            return (
              <Button variant="bare" key={key} onClick={() => onGap(key)} style={{ display: 'block', width: '100%', margin: '2px 0', padding: '2px 8px', fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--fg-muted)', background: tint('var(--fg)', 4), border: '1px dashed rgba(var(--ink-rgb), 0.18)', borderRadius: 8, cursor: 'pointer', textAlign: 'center' }}>
                {it.count} unchanged line{it.count === 1 ? '' : 's'} — show
              </Button>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Stat({ label, value, mark, note }: { label: string; value: React.ReactNode; mark?: string; note?: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
      <dt style={{ fontSize: 11, fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)' }}>{label}</dt>
      <dd style={{ margin: 0, fontSize: 15, fontFamily: 'var(--mono)', color: 'var(--fg-strong)' }}>{mark ? <span aria-hidden>{mark} </span> : null}{value}{note ? <span style={{ fontSize: 11, color: 'var(--fg-muted)' }}> {note}</span> : null}</dd>
    </div>
  );
}

const SPEECH_TOP = 5;

/** Who speaks how much, before and after: the few who speak most, the rest in a short scrolling list. */
function WhoSpeaks({ speech }: { speech: Speech }) {
  const [all, setAll] = useState(false);
  if (speech.rows.length === 0) return null;
  const top = speech.rows.slice(0, SPEECH_TOP);
  const rest = speech.rows.slice(SPEECH_TOP);
  const line = (r: Speech['rows'][number]) => (
    <li key={r.name} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0 12px', fontSize: 12 }}>
      <span style={{ fontFamily: 'var(--script)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</span>
      <span style={{ fontFamily: 'var(--mono)', color: 'var(--fg-muted)', whiteSpace: 'nowrap' }}>
        {r.shareBefore}% <span aria-label="became">→</span> {r.shareAfter}% · {r.before} <span aria-label="became">→</span> {r.after} lines
      </span>
    </li>
  );
  return (
    <section aria-label="Who speaks" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontFamily: 'var(--mono)', color: 'var(--fg-muted)', textTransform: 'uppercase', fontSize: 11, letterSpacing: 'var(--caps-track)' }}>
        Who speaks, of {speech.totals.before} → {speech.totals.after} dialogue lines
      </span>
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 2 }}>{top.map(line)}</ul>
      {rest.length > 0 && (
        <>
          <Button variant="quiet" size="sm" aria-expanded={all} onClick={() => setAll((v) => !v)} style={{ alignSelf: 'flex-start' }}>
            {all ? 'Show fewer' : `Show the other ${rest.length}`}
          </Button>
          {all && <ul aria-label="The other characters" style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 160, overflowY: 'auto' }}>{rest.map(line)}</ul>}
        </>
      )}
    </section>
  );
}

function Stats({ c, speech }: { c: Comparison; speech: Speech }) {
  const { scenes, lines, words, pages } = c.stats;
  const share = compareShares(c);
  const pct = (n: number | null) => (n === null ? undefined : `${n}%`);
  return (
    <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--hairline)', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(92px, 1fr))', gap: '8px 12px' }}>
        <Stat label="Scenes added" value={scenes.added} mark="+" />
        <Stat label="Scenes cut" value={scenes.removed} mark="−" />
        <Stat label="Scenes changed" value={scenes.changed} mark="~" />
        <Stat label="Scenes that differ" value={pct(share.scenes) ?? '—'} note={pct(share.scenes) ? 'of the scenes' : undefined} />
        <Stat label="Scenes moved" value={scenes.moved} mark="↕" />
        <Stat label="Dialogue changed" value={lines.dialogue} note={pct(share.dialogue)} />
        <Stat label="Action changed" value={lines.action} note={pct(share.action)} />
        <Stat label="Headings changed" value={lines.heading} note={pct(share.heading)} />
        {c.stats.movedLines > 0 && <Stat label="Lines moved" value={c.stats.movedLines} mark="↕" />}
        <Stat label="Words" value={`+${words.added} −${words.removed}`} />
        <Stat label="Pages changed" value={`${pages.changed} of ${pages.after}`} note={pct(share.pages)} />
      </dl>
      {c.renames.length > 0 && (
        <p style={{ margin: 0, fontSize: 12, color: 'var(--fg)' }}>
          <span style={{ fontFamily: 'var(--mono)', color: 'var(--fg-muted)', textTransform: 'uppercase', fontSize: 11, letterSpacing: 'var(--caps-track)' }}>Renamed </span>
          {c.renames.map((r, i) => (
            <span key={r.from} style={{ fontFamily: 'var(--script)' }}>{i ? ', ' : ''}{r.from} <span aria-label="became">→</span> {r.to} <span style={{ color: 'var(--fg-muted)' }}>({r.cues} cue{r.cues === 1 ? '' : 's'}, {r.scenes} scene{r.scenes === 1 ? '' : 's'})</span></span>
          ))}
        </p>
      )}
      <WhoSpeaks speech={speech} />
    </div>
  );
}

export function CompareVersions({
  isOpen, onClose, revisions, draft, loading = false, readOthers, onTake, onBranch, projectTitle = 'Project', scriptTitle = 'Script', accent = null, logo = null,
}: {
  isOpen: boolean;
  onClose: () => void;
  revisions: Revision[];
  draft: string;
  /** True while the locked revisions are still being read. */
  loading?: boolean;
  /** Reads the other scripts (of the same project) that can be put on either side, as they are now. */
  readOthers?: () => Promise<OtherScript[]>;
  /** Put reviewed words on screen as one edit; without it there is no review mode. */
  onTake?: (text: string) => void;
  /** Keep a reviewed result as a new branch of the open script; without it, two versions neither of which is the draft cannot be reviewed. */
  onBranch?: (text: string, title: string) => Promise<void>;
  projectTitle?: string;
  scriptTitle?: string;
  accent?: string | null;
  logo?: string | null;
}) {
  const { toast } = useToast();
  const stacked = useMediaQuery('(max-width: 759px)');
  const versions = useMemo(() => (
    [...revisions].sort((a, b) => b.date.localeCompare(a.date)).map((r) => ({ id: r.id, label: r.label, date: r.date }))
  ), [revisions]);

  // Read when Compare opens and again when a script is picked, so a script saved since is compared as it is now.
  const [read, setRead] = useState<{ list: OtherScript[]; state: 'loading' | 'ready' | 'error' }>(() => ({ list: [], state: readOthers ? 'loading' : 'ready' }));
  const others = read.list;
  const reader = useRef(readOthers);
  useEffect(() => { reader.current = readOthers; });
  const latest = useRef(0);
  const loadOthers = useCallback(() => {
    if (!reader.current) return;
    const mine = ++latest.current;
    reader.current().then(
      (list) => { if (mine === latest.current) setRead({ list, state: 'ready' }); },
      () => {
        if (mine !== latest.current) return;
        // What was read earlier may be out of date: it is dropped, not shown as current.
        setRead({ list: [], state: 'error' });
        toast('Could not read the other scripts. Check your connection, then open Compare again.', 'error');
      },
    );
  }, [toast]);
  useEffect(() => { if (isOpen) loadOthers(); }, [isOpen, loadOthers]);

  const [fromId, setFromId] = useState<string>(() => versions[0]?.id ?? DRAFT);
  const [toId, setToId] = useState<string>(DRAFT);
  // With no locked revision both sides start on the draft; choosing another script on either side is the comparison.
  const [filter, setFilter] = useState<ChangeFilter>('all');
  const [cursor, setCursor] = useState(-1);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [gaps, setGaps] = useState<Set<string>>(new Set());
  const [unchangedOpen, setUnchangedOpen] = useState<Set<string>>(new Set());
  const [announce, setAnnounce] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  // Revisions load after the editor does: pick the newest once they arrive, unless the person already chose.
  const chosen = useRef(false);
  useEffect(() => { if (!chosen.current && versions[0]) setFromId(versions[0].id); }, [versions]);

  const [file, setFile] = useState<{ name: string; content: string } | null>(null);
  const [opening, setOpening] = useState(false);
  const openFile = async (picked: File) => {
    setOpening(true);
    try {
      const { text, note } = await readScriptFile(picked);
      setFile({ name: picked.name, content: text });
      // Draft to file, so the marks read as what the file would change (Swap turns it round).
      chosen.current = true; setFromId(DRAFT); setToId(FILE); resetView();
      if (note) toast(note.trim(), 'info');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setOpening(false);
    }
  };

  const otherOf = (id: string) => (id.startsWith(OTHER) ? others.find((o) => OTHER + o.id === id) : undefined);
  const nameOf = (id: string) => (id === DRAFT ? 'Current draft' : id === FILE && file ? file.name : otherOf(id)?.title ?? versions.find((v) => v.id === id)?.label ?? 'That revision');
  const textOf = (id: string) => (id === DRAFT ? draft : id === FILE && file ? file.content : otherOf(id)?.content ?? revisions.find((r) => r.id === id)?.snapshot ?? '');
  const fromText = textOf(fromId);
  const toText = textOf(toId);
  const gone = [fromId, toId].some((id) => id.startsWith(OTHER) && !otherOf(id));
  // One version against itself compares nothing: ask for a second one.
  const unpicked = fromId === toId || gone;

  const [comparison, failed] = useMemo((): [Comparison | null, boolean] => {
    if (unpicked) return [null, false];
    try { return [compareScripts(fromText, toText), false]; } catch { return [null, true]; }
  }, [fromText, toText, unpicked]);
  useEffect(() => { if (failed) toast('Could not compare these two versions. Try again.', 'error'); }, [failed, toast]);

  const speech = useMemo(() => (comparison ? compareSpeech(fromText, toText, comparison.renames) : { rows: [], totals: { before: 0, after: 0 } }), [comparison, fromText, toText]);
  const refs = useMemo(() => (comparison ? changeRefs(comparison, filter) : []), [comparison, filter]);
  const items = useMemo(() => (comparison ? groupScenes(comparison, filter) : []), [comparison, filter]);
  const resetView = () => { setCursor(-1); setAnnounce(''); setGaps(new Set()); setClosed(new Set()); };

  const at = cursor < refs.length ? cursor : -1;
  const go = useCallback((delta: 1 | -1) => {
    if (!refs.length) return;
    const next = at < 0 ? (delta === 1 ? 0 : refs.length - 1) : (at + delta + refs.length) % refs.length;
    const ref = refs[next];
    setClosed((c) => { if (!c.has(ref.sceneId)) return c; const n = new Set(c); n.delete(ref.sceneId); return n; });
    setCursor(next);
    setAnnounce(`Change ${next + 1} of ${refs.length}: ${ref.label}`);
  }, [at, refs]);

  // Once the change is on screen: bring it to the middle and put focus on it.
  const currentId = at >= 0 ? refs[at].id : null;
  useEffect(() => {
    if (!currentId) return;
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(currentId);
      if (!el) return;
      el.scrollIntoView?.({ block: 'center', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      el.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [currentId]);

  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen && !wasOpen.current) { wasOpen.current = true; dialogRef.current?.focus(); }
    if (!isOpen) wasOpen.current = false;
  }, [isOpen]);

  if (!isOpen) return null;

  // Review mode needs the draft on one side and something else on the other, and a difference to take.
  const reviewFrom = fromId === DRAFT ? toId : toId === DRAFT ? fromId : null;
  const canReview = !!onTake && !!reviewFrom && reviewFrom !== DRAFT && !!comparison && !comparison.identical;
  // Neither side the draft: B's changes are taken into A and the result is kept as a branch, so the draft is never touched.
  const canBranch = !!onBranch && fromId !== DRAFT && toId !== DRAFT && !!comparison && !comparison.identical;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; }
    const t = e.target as HTMLElement;
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); go(1); }
    else if (e.key === 'p' || e.key === 'P') { e.preventDefault(); go(-1); }
  };

  const select = (value: string, onChange: (v: string) => void, label: string) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--fg-muted)' }}>
      {label}
      <Select
        size="sm" value={value}
        onChange={(e) => { chosen.current = true; onChange(e.target.value); resetView(); if (e.target.value.startsWith(OTHER)) loadOthers(); }}
        style={{ maxWidth: stacked ? 'none' : 230 }}
      >
        <option value={DRAFT}>Current draft</option>
        {versions.map((v) => <option key={v.id} value={v.id}>{v.label}{v.date ? ` · ${when(v.date)}` : ''}</option>)}
        {file && <option value={FILE}>{file.name} (file)</option>}
        {others.length > 0 && (
          <optgroup label="Other scripts">
            {others.map((o) => <option key={o.id} value={OTHER + o.id}>{o.title || 'Untitled'}</option>)}
          </optgroup>
        )}
      </Select>
    </label>
  );

  const reading = loading || (revisions.length === 0 && read.state === 'loading');
  const nothingToCompare = revisions.length === 0 && read.state === 'ready' && others.length === 0;
  const message = (text: string, role?: 'status') => <div role={role} style={{ padding: 24, textAlign: 'center', fontSize: 13, color: 'var(--fg-muted)' }}>{text}</div>;
  const fileButton = (
    <FileButton label="File to compare" accept=".fountain,.txt,.fdx,.pdf,.highland,.celtx" onFile={openFile} disabled={opening}>{opening ? 'Reading the file…' : 'Compare a file…'}</FileButton>
  );

  return (
    <>
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 100000, background: 'color-mix(in srgb, var(--bg) 72%, transparent)', display: 'flex', alignItems: stacked ? 'flex-end' : 'center', justifyContent: 'center', padding: stacked ? 'var(--mc-safe-top) 0 0' : 'calc(24px + var(--mc-safe-top)) calc(24px + var(--mc-safe-right)) calc(24px + var(--mc-safe-bottom) + var(--kb, 0px)) calc(24px + var(--mc-safe-left))' }}
    >
      <m.div
        ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Compare script versions" onKeyDown={onKeyDown}
        initial={{ opacity: 0, y: stacked ? 40 : 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR.base }}
        onClick={(e) => e.stopPropagation()}
        style={{ background: 'var(--bg-2)', border: '1px solid var(--line)', borderRadius: stacked ? '14px 14px 0 0' : 14, width: '100%', maxWidth: 1180, height: stacked ? '94dvh' : 'min(90dvh, 900px)', display: 'flex', flexDirection: 'column', outline: 'none', boxShadow: '0 40px 100px color-mix(in srgb, var(--bg) 90%, transparent)' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '12px 16px', borderBottom: '1px solid rgba(var(--ink-rgb), 0.08)', flexShrink: 0 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontFamily: 'var(--display)', letterSpacing: '-0.02em', color: 'var(--fg)' }}>Compare versions</h3>
          <Button aria-label="Close" onClick={onClose} variant="ghost" size="sm"><X size={16} aria-hidden /></Button>
        </div>

        {reading ? message('Reading the versions…', 'status')
          : revisions.length === 0 && read.state === 'error' ? message('The other scripts could not be read. Check your connection, then open Compare again.', 'status')
          : nothingToCompare && !file ? (
            <div style={{ textAlign: 'center', paddingBottom: 24 }}>
              {message('Only one version so far. Lock a revision, or compare the draft with a file.')}
              {fileButton}
            </div>
          )
          : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', borderBottom: '1px solid var(--hairline)', flexWrap: 'wrap', flexShrink: 0 }}>
                {select(fromId, setFromId, 'Version A')}
                <Button variant="quiet" size="sm" aria-label="Swap A and B" title="Swap A and B" onClick={() => { chosen.current = true; setFromId(toId); setToId(fromId); resetView(); }}><ArrowLeftRight size={14} aria-hidden /></Button>
                <ArrowRight size={14} aria-hidden style={{ color: 'var(--fg-dim)', display: stacked ? 'none' : undefined }} />
                {select(toId, setToId, 'Version B')}
                {fileButton}
              </div>

              {comparison && <Stats c={comparison} speech={speech} />}

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px', borderBottom: '1px solid var(--hairline)', flexWrap: 'wrap', flexShrink: 0 }}>
                <FilterBar label="Show" groups={[{ name: 'Show', value: filter, onChange: (v: ChangeFilter) => { setFilter(v); resetView(); }, options: FILTERS.map((f) => ({ value: f.id, label: f.label })) }]} />
                <span style={{ flex: 1 }} />
                <Button variant="quiet" size="sm" onClick={() => go(-1)} disabled={!refs.length} aria-keyshortcuts="P"><span aria-hidden>↑ </span>Previous change</Button>
                <Button variant="quiet" size="sm" onClick={() => go(1)} disabled={!refs.length} aria-keyshortcuts="N">Next change<span aria-hidden> ↓</span></Button>
                <span style={{ fontSize: 12, fontFamily: 'var(--mono)', color: 'var(--fg-muted)', minWidth: 90 }}>
                  {refs.length ? (at >= 0 ? `${at + 1} of ${refs.length}` : `${refs.length} change${refs.length === 1 ? '' : 's'}`) : unpicked ? '' : 'No changes'}
                </span>
                {!stacked && <span style={{ fontSize: 11, color: 'var(--fg-dim)' }}><kbd>N</kbd> next · <kbd>P</kbd> previous</span>}
                {canReview && (
                  <Button size="sm" onClick={() => setReviewing(true)}>
                    Review into draft…
                  </Button>
                )}
                {canBranch && (
                  <Button size="sm" onClick={() => setReviewing(true)}>
                    Review into a branch…
                  </Button>
                )}
                {comparison && (
                  <PrintButton local label="the change report" build={() => compareDoc({
                    project: projectTitle, script: scriptTitle, accent, logo, fromLabel: nameOf(fromId), toLabel: nameOf(toId), comparison, filter,
                    generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
                  })} />
                )}
              </div>
              <div role="status" aria-live="polite" style={SR_ONLY}>{announce}</div>

              {!stacked && comparison && !comparison.identical && (
                <div aria-hidden style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, padding: '6px 20px 0', fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--fg-muted)', flexShrink: 0 }}>
                  <span>A · {nameOf(fromId)}</span><span>B · {nameOf(toId)}</span>
                </div>
              )}

              <div ref={bodyRef} style={{ flex: 1, overflowY: 'auto', padding: '6px 12px 20px' }}>
                {unpicked ? message(gone ? 'That script is not available. Pick another version.' : others.length ? 'Pick a script as Version A or Version B to compare.' : 'Pick two different versions to compare.', 'status')
                  : !comparison ? message('These two versions could not be compared. Pick two others, or try again.')
                  : comparison.identical ? message(`No changes between ${nameOf(fromId)} and ${nameOf(toId)}.`)
                  : items.length === 0 || (refs.length === 0 && filter === 'all') ? message(comparison.renames.length ? 'Nothing else differs: the only change is the renamed character.' : 'No scenes differ.')
                  : refs.length === 0 ? message('Nothing differs under this filter.')
                  : items.map((it, i) => {
                    if (it.type === 'unchanged') {
                      const key = it.scenes[0].id;
                      const open = unchangedOpen.has(key);
                      return (
                        <div key={`u-${key}`} style={{ padding: '4px 0' }}>
                          <Button variant="bare" aria-expanded={open} onClick={() => setUnchangedOpen((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; })}
                            style={{ display: 'block', width: '100%', padding: '6px 8px', fontSize: 12, fontFamily: 'var(--mono)', color: 'var(--fg-muted)', background: tint('var(--fg)', 4), border: '1px dashed rgba(var(--ink-rgb), 0.18)', borderRadius: 8, cursor: 'pointer', textAlign: 'center' }}>
                            {it.scenes.length} {filter === 'all' ? 'unchanged scene' : 'scene'}{it.scenes.length === 1 ? '' : 's'}{filter === 'all' ? '' : ' with nothing to show'} — {open ? 'hide' : 'show'}
                          </Button>
                          {open && (
                            <ul style={{ margin: '6px 0 2px', padding: '0 0 0 16px', fontFamily: 'var(--script)', fontSize: 12, color: 'var(--fg-muted)' }}>
                              {it.scenes.map((s) => <li key={s.id}>{s.heading || 'Before the first scene'}</li>)}
                            </ul>
                          )}
                        </div>
                      );
                    }
                    const s = it.scene;
                    return (
                      <SceneBlock
                        key={`${s.id}-${i}`} scene={s} filter={filter} stacked={stacked} open={!closed.has(s.id)} currentId={currentId}
                        onToggle={() => setClosed((c) => { const n = new Set(c); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n; })}
                        expandedGaps={gaps} onGap={(k) => setGaps((g) => new Set(g).add(k))}
                      />
                    );
                  })}
              </div>
            </>
          )}
      </m.div>
    </div>
    {reviewing && canBranch && onBranch && (
      <ReviewChanges
        draft={textOf(fromId)} baseTitle={nameOf(fromId)} otherTitle={nameOf(toId)} otherText={textOf(toId)}
        onApply={(text) => {
          const title = `${scriptTitle} (${nameOf(fromId)} + ${nameOf(toId)})`;
          onBranch(text, title).then(
            () => { toast(`Branch “${title}” made and opened. This script stays as it was.`, 'success'); onClose(); },
            (e: Error) => toast(`Could not make the branch: ${e.message}. Nothing was changed; try again.`, 'error'),
          );
        }}
        onClose={() => { setReviewing(false); dialogRef.current?.focus(); }} toast={toast}
      />
    )}
    {reviewing && canReview && reviewFrom && onTake && (
      <ReviewChanges
        draft={draft} otherTitle={nameOf(reviewFrom)} otherText={textOf(reviewFrom)}
        onApply={onTake} onClose={() => { setReviewing(false); dialogRef.current?.focus(); }} toast={toast}
      />
    )}
    </>
  );
}
