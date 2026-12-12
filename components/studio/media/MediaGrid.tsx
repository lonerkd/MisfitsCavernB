'use client';

import React, { useMemo, useState } from 'react';
import { Archive, Check, Globe, Link2, Search } from 'lucide-react';
import { useSignedUrls, mediaSrc, type Media } from '@/lib/studio';
import { MediaThumbVisual, kindLabel } from './MediaThumb';
import { removedNote } from '@/lib/moderation/moderation';
import { cx } from '../ui';
import { Chip } from '@/components/ui/Chip';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import s from '../studio.module.css';
import { Skeleton } from '@/components/ui/Skeleton';

export type KindFilter = 'all' | Media['kind'];

/** Where an item is used: on scenes, filed nowhere yet, or in the lookbook. */
export type LinkageFilter = 'all' | 'scenes' | 'unfiled' | 'lookbook';
export const LINKAGE_FILTERS: Array<{ id: LinkageFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'scenes', label: 'On scenes' },
  { id: 'unfiled', label: 'Unfiled' },
  { id: 'lookbook', label: 'In lookbook' },
];
export function matchesLinkage(m: Pick<Media, 'shared' | 'board'>, linkage: LinkageFilter, sceneCount: number): boolean {
  if (linkage === 'scenes') return sceneCount > 0;
  if (linkage === 'lookbook') return m.shared;
  if (linkage === 'unfiled') return sceneCount === 0 && !m.board && !m.shared;
  return true;
}
const KINDS: Array<{ id: KindFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Images' },
  { id: 'video', label: 'Video' },
  { id: 'audio', label: 'Audio' },
  { id: 'document', label: 'PDFs' },
  { id: 'link', label: 'Links' },
  { id: 'note', label: 'Notes' },
];

/** Kind + board filters and search over a media list. */
export function useMediaFilters(items: Media[], sceneCounts?: Map<string, string[]>) {
  const [kind, setKind] = useState<KindFilter>('all');
  const [board, setBoard] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [linkage, setLinkage] = useState<LinkageFilter>('all');
  const boards = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of items) if (m.board) counts.set(m.board, (counts.get(m.board) ?? 0) + 1);
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);
  const kindCounts = useMemo(() => {
    const c: Record<string, number> = { all: items.length };
    for (const m of items) c[m.kind] = (c[m.kind] ?? 0) + 1;
    return c;
  }, [items]);
  // A board filter that no longer exists (renamed by a teammate) falls away.
  const activeBoard = board && boards.some(([b]) => b === board) ? board : null;
  const q = query.trim().toLowerCase();
  const archivedCount = items.filter((m) => m.lifecycle === 'archived').length;
  const linkageCounts = useMemo(() => {
    const c: Record<LinkageFilter, number> = { all: items.length, scenes: 0, unfiled: 0, lookbook: 0 };
    for (const m of items) for (const l of LINKAGE_FILTERS) if (l.id !== 'all' && matchesLinkage(m, l.id, sceneCounts?.get(m.id)?.length ?? 0)) c[l.id]++;
    return c;
  }, [items, sceneCounts]);
  const filtered = items.filter((m) =>
    matchesLinkage(m, linkage, sceneCounts?.get(m.id)?.length ?? 0) &&
    (showArchived || m.lifecycle !== 'archived') &&
    (kind === 'all' || m.kind === kind) &&
    (!activeBoard || m.board === activeBoard) &&
    (!q || m.title.toLowerCase().includes(q) || (m.board ?? '').toLowerCase().includes(q) || (m.notes ?? '').toLowerCase().includes(q)),
  );
  return { kind, setKind, board: activeBoard, setBoard, query, setQuery, boards, kindCounts, filtered, showArchived, setShowArchived, archivedCount, linkage, setLinkage, linkageCounts, hasLinkage: !!sceneCounts };
}

export function MediaFilters({ f }: { f: ReturnType<typeof useMediaFilters> }) {
  // One filter bar, not stacked pill rows (owner, 2026-12-11: "two rows of
  // filters… everything on every page being this little bit awkward looking
  // buttons"). Groups are labelled and separated; the archived toggle is a
  // disc, because it is a state, not a filter choice.
  const groupLabel = (text: string) => (
    <span aria-hidden style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)' }}>{text}</span>
  );
  const rule = <span aria-hidden style={{ width: 1, alignSelf: 'stretch', background: 'rgba(var(--ink-rgb), 0.1)' }} />;
  return (
    <div className={s.toolbar} style={{ marginBottom: 20, flexWrap: 'wrap', rowGap: 10 }}>
      <div className={s.chips} role="group" aria-label="Filter by type" style={{ alignItems: 'center' }}>
        {groupLabel('Type')}
        {KINDS.filter((k) => k.id === 'all' || f.kindCounts[k.id]).map((k) => (
          <Chip key={k.id} selected={f.kind === k.id} onClick={() => f.setKind(k.id)}>
            {k.label} <span className={s.count}>{f.kindCounts[k.id] ?? 0}</span>
          </Chip>
        ))}
      </div>
      {f.hasLinkage && (
        <>
          {rule}
          <div className={s.chips} role="group" aria-label="Filter by where it is used" style={{ alignItems: 'center' }}>
            {groupLabel('Used')}
            {LINKAGE_FILTERS.map((l) => (
              <Chip key={l.id} selected={f.linkage === l.id} onClick={() => f.setLinkage(l.id)}>
                {l.label} <span className={s.count}>{f.linkageCounts[l.id]}</span>
              </Chip>
            ))}
          </div>
        </>
      )}
      {f.boards.length > 0 && (
        <>
          {rule}
          <div className={s.chips} role="group" aria-label="Filter by board" style={{ alignItems: 'center' }}>
            {groupLabel('Board')}
            <Chip selected={!f.board} onClick={() => f.setBoard(null)}>All boards</Chip>
            {f.boards.map(([b, n]) => (
              <Chip key={b} selected={f.board === b} onClick={() => f.setBoard(f.board === b ? null : b)}>
                {b} <span className={s.count}>{n}</span>
              </Chip>
            ))}
          </div>
        </>
      )}
      {f.archivedCount > 0 && (
        <span className={cx(s.row)} style={{ gap: 6, alignItems: 'center' }}>
          {groupLabel(`Archived ${f.archivedCount}`)}
          <DiscSwitch label="Show archived" on={f.showArchived} onChange={f.setShowArchived} hideState />
        </span>
      )}
      <label className={cx(s.row, s.search)} style={{ gap: 6, marginLeft: 'auto' }}>
        <Search size={13} className={s.dim} aria-hidden />
        <span className={s.srOnly}>Search the library</span>
        <input className={s.input} type="search" placeholder="Search library" aria-label="Search titles, boards and notes" value={f.query} onChange={(e) => f.setQuery(e.target.value)} />
      </label>
    </div>
  );
}

export function MediaGrid({
  items,
  onOpen,
  selected,
  sceneCounts,
}: {
  items: Media[];
  onOpen: (m: Media) => void;
  /** When set, cards act as a multi-select. */
  selected?: Set<string>;
  sceneCounts?: Map<string, string[]>;
}) {
  const signed = useSignedUrls(items.map((m) => (m.kind === 'image' || m.kind === 'video' ? m.storage_path : null)));
  return (
    <div className={s.grid}>
      {items.map((m) => {
        const isSelected = selected?.has(m.id) ?? false;
        const scenes = sceneCounts?.get(m.id)?.length ?? 0;
        return (
          <button
            key={m.id}
            type="button"
            className={cx(s.card, isSelected && s.cardSelected)}
            onClick={() => onOpen(m)}
            aria-pressed={selected ? isSelected : undefined}
            aria-label={`${m.title || 'Untitled'} — ${kindLabel(m.kind)}`}
          >
            <div className={s.thumb}>
              <MediaThumbVisual media={m} src={mediaSrc(m, signed)} />
              {isSelected && <span className={s.check}><Check size={13} /></span>}
            </div>
            <div className={s.cardBody}>
              <div className={s.cardTitle}>{m.title || 'Untitled'}</div>
              <div className={s.cardMeta}>
                {m.board && <span className={s.tag}>{m.board}</span>}
                {scenes > 0 && <span className={cx(s.tag, s.tagStudio)}><Link2 size={9} /> {scenes} scene{scenes === 1 ? '' : 's'}</span>}
                {m.shared && <span className={cx(s.tag, s.tagShared)}><Globe size={9} /> Shared</span>}
                {m.hidden_at && <span className={s.tag} title={removedNote('media', m.hidden_reason)}>Removed by moderators</span>}
                {m.lifecycle === 'archived' && <span className={cx(s.tag, s.tagArchived)}><Archive size={9} /> Archived</span>}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function GridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className={s.grid} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => <Skeleton key={i} height="auto" className={s.skeletonCard} />)}
    </div>
  );
}
