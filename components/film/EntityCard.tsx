'use client';

// The card: opens any scene, character, location or shoot day from anywhere in
// the Studio and shows its facts, what the film graph connects it to, and what
// has been attached to it. Open it with `useStudio().openCard(id)`.
// What it shows is `lib/film/card.ts`; this only draws it.

import { Input } from '@/components/ui/Input';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { lazyPanel } from '@/components/ui/lazyPanel';
import { ArrowLeft, GitBranch, X } from 'lucide-react';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { useStudio } from '@/components/studio/StudioContext';
import { MeetingMeet } from '@/components/google/MeetingMeet';
import { useCharacters, useSceneCharacters, useProjectLocations, useShootDays } from '@/lib/studio';
import { attach, detach, kindName, useEntities, useLinks } from '@/lib/film/links';
import { undoableDelete } from '@/lib/os/undo-rows';
import { useItems } from '@/lib/film/items';
import { toPacks } from '@/lib/os/packs';
import { formatKindsOf } from '@/lib/formats/core';
import { useFormats } from '@/lib/formats/formats';
import { kindDefOf, kindsFor } from '@/lib/os/kinds';
import { SkeletonList } from '@/components/ui/Skeleton';
const ItemEditor = lazyPanel(() => import('./ItemEditor').then((m) => m.ItemEditor));
import { attachCandidates, cardOf, type CardScene } from '@/lib/film/card';
import { openBoard } from '@/lib/studio/canvas-nav';
import { BranchedBoards } from '@/components/film/BranchedBoards';
import { ProvenancePanel } from '@/components/film/ProvenancePanel';
import { UnstuckPanel } from '@/components/craft/UnstuckPanel';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { useLoadingHold } from '@/components/ui/useLoadingHold';
import { PlainButton } from '@/components/ui/PlainButton';

export function EntityCardHost() {
  const { project, userId, scenes, castOf, cardId, closeCard, recordsByScene } = useStudio();
  const open = cardId !== null;
  const scope = open ? project.id : null;
  const entities = useEntities(scope);
  const links = useLinks(scope);
  const characters = useCharacters(scope);
  const sceneCharacters = useSceneCharacters(scope);
  const places = useProjectLocations(scope);
  const days = useShootDays(scope);
  const items = useItems(scope);
  const { formats } = useFormats();
  const format = project.project_type;
  const kinds = useMemo(() => kindsFor(format, project.settings?.kinds, toPacks(project.settings?.packs, format), formatKindsOf(formats)), [format, project.settings?.kinds, project.settings?.packs, formats]);
  const [editing, setEditing] = useState(false);
  // Where you've been inside the card, so Back works after following a link.
  const [trail, setTrail] = useState<string[]>([]);
  const current = trail[trail.length - 1] ?? cardId;
  const panel = useRef<HTMLElement>(null);
  const { toast } = useToast();
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');

  // A new card opened from outside starts a fresh trail.
  useOnChange(cardId, () => setTrail([]));
  useOnChange(current, () => { setPicking(false); setQuery(''); setEditing(false); });
  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeCard(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closeCard]);

  const card = useMemo(() => {
    if (!current) return null;
    return cardOf(current, {
      entities: entities.rows,
      links: links.rows,
      scenes: scenes.rows as CardScene[],
      characters: characters.rows,
      places: places.rows,
      days: days.rows,
      castOf: (s) => { const row = scenes.rows.find((r) => r.id === s.id); return row ? castOf(row) : []; },
      sceneCharacters: sceneCharacters.rows,
      recordsByScene,
      items: items.rows,
      kinds,
    });
  }, [current, items.rows, kinds, entities.rows, links.rows, scenes.rows, characters.rows, places.rows, days.rows, castOf, sceneCharacters.rows, recordsByScene]);

  const currentItem = current ? items.rows.find((i) => i.id === current) : undefined;
  const candidates = useMemo(
    () => (current && picking ? attachCandidates(current, entities.rows, links.rows, query) : []),
    [current, picking, entities.rows, links.rows, query],
  );

  const waiting = useLoadingHold(entities.status === 'loading' && !card);

  if (!open) return null;

  const doAttach = async (otherId: string) => {
    if (!current) return;
    const res = await attach(project.id, current, otherId);
    if ('error' in res) { toast(`Could not attach it: ${res.error}`, 'error'); return; }
    void links.reload();
  };
  const doDetach = async (linkId: string) => {
    try {
      await undoableDelete({ label: 'Removed a link', sources: [{ table: 'links', column: 'id', value: linkId }], remove: async () => { const error = await detach(linkId); if (error) throw new Error(error); }, after: () => links.reload(), redoAfter: () => links.reload() });
    } catch (e) { toast(`Could not remove it: ${e instanceof Error ? e.message : 'try again'}`, 'error'); return; }
    void links.reload();
  };
  // "Branch from here": a new board, in Library › Mood boards, with this thing in the middle and what it links to around it.
  const branch = async () => {
    if (!current || !card) return;
    try {
      // Loaded on the press: the card ships everywhere in the Studio, the canvas code only when someone branches.
      const [{ branchBoard, parentBoardOf }, { branchSeed }] = await Promise.all([import('@/lib/studio/canvas-api'), import('@/lib/studio/canvas')]);
      // A board that already holds this thing is the branch's parent, so "Fold back in" has somewhere to go.
      const parent = await parentBoardOf(project.id, current).catch(() => null);
      const made = await branchBoard(project.id, userId, { origin: { id: current, label: card.title }, parent, seed: branchSeed(current, links.rows, entities.rows) });
      closeCard();
      openBoard(made.board.id);
    } catch (e) { toast(`Could not start the branch: ${e instanceof Error ? e.message : 'try again'}`, 'error'); }
  };
  const loading = entities.status === 'loading';
  const failed = entities.status === 'error';

  const groupTitle: React.CSSProperties = { margin: '16px 0 6px', fontSize: 12, color: 'var(--fg-muted)', fontWeight: 600 };
  // Portalled to <body>: the Studio's sticky bar (z-index 100) sits in a stacking context the card would otherwise share, and covered
  // the card's Close button (found by e2e/document-card.spec.ts).
  return createPortal(
    <aside
      ref={panel}
      tabIndex={-1}
      role="dialog"
      aria-label={card ? `${kindName(card.kind)}: ${card.title}` : 'Card'}
      style={{
        position: 'fixed', top: 0, right: 0, bottom: 0, width: 'min(420px, calc(100vw - var(--mc-safe-left)))', zIndex: 120, overflowY: 'auto',
        background: 'var(--bg-2)', color: 'var(--fg)', borderLeft: '1px solid var(--border-2)', padding: 'calc(16px + var(--mc-safe-top)) max(16px, var(--mc-safe-right)) calc(96px + var(--mc-safe-bottom)) 16px', outline: 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {trail.length > 0 && (
          <Button type="button" aria-label="Back" onClick={() => setTrail((t) => t.slice(0, -1))} variant="ghost" size="sm" style={{ display: 'inline-flex' }}><ArrowLeft size={16} aria-hidden /></Button>
        )}
        <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{card ? kindName(card.kind) : ''}</span>
        <Button type="button" aria-label="Close card" onClick={closeCard} variant="ghost" size="sm" style={{ marginLeft: 'auto', display: 'inline-flex' }}><X size={16} aria-hidden /></Button>
      </div>

      {waiting && <SkeletonList label="Loading this card" rows={3} height={28} radius="xs" />}
      {failed && <p role="alert" style={{ color: 'var(--danger)' }}>Could not load this card. <Button type="button" onClick={() => void entities.reload()} variant="ghost" size="sm">Try again</Button></p>}
      {!waiting && !loading && !failed && !card && <p style={{ color: 'var(--fg-muted)' }}>This isn’t here any more.</p>}

      {!waiting && card && (
        <>
          <h2 style={{ fontFamily: 'var(--display)', fontSize: '1.4rem', margin: '4px 0 12px', color: 'var(--fg-strong)' }}>{card.title}</h2>
          {card.facts.length > 0 && (
            <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 12px', margin: 0, fontSize: 14 }}>
              {card.facts.map((f) => (
                <React.Fragment key={f.label}>
                  <dt style={{ color: 'var(--fg-muted)' }}>{f.label}</dt>
                  <dd style={{ margin: 0 }}>{f.value}</dd>
                </React.Fragment>
              ))}
            </dl>
          )}
          {/* The card's actions: Branch from here, and others' tools beside it (the "Stuck?" help, workstream G). */}
          <div data-card-actions style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            <Button variant="quiet" size="sm" leftIcon={<GitBranch aria-hidden />} onClick={() => void branch()}>Branch from here</Button>
            <UnstuckPanel projectId={project.id} format={format} entity={{ id: card.id, kind: card.kind, label: card.title }} status={typeof currentItem?.fields.status === 'string' ? currentItem.fields.status : null} entities={entities.rows} links={links.rows} scenes={scenes.rows} onOpen={(id) => setTrail((t) => [...t, id])} />
          </div>
          {currentItem?.kind === 'meeting' && !editing && <div style={{ marginTop: 10 }}><MeetingMeet item={currentItem} userId={userId} /></div>}
          {currentItem && (editing
            ? <ItemEditor item={currentItem} def={kindDefOf(kinds, currentItem.kind)} onDone={() => setEditing(false)} onRemoved={() => { void entities.reload(); void links.reload(); closeCard(); }} />
            : <Button type="button" onClick={() => setEditing(true)} variant="ghost" size="sm" style={{ marginTop: 10 }}>Edit details</Button>)}
          <BranchedBoards projectId={project.id} entityId={card.id} onOpen={(boardId) => { closeCard(); openBoard(boardId); }} />
          <ProvenancePanel projectId={project.id} entityId={card.id} onOpen={(id) => setTrail((t) => [...t, id])} />
          {[...card.connected, ...card.attached].map((g) => (
            <section key={g.title} aria-label={g.title}>
              <h3 style={groupTitle}>{g.title}</h3>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4 }}>
                {g.items.map((item) => (
                  <li key={item.id} style={{ display: 'flex', gap: 6 }}>
                    <PlainButton type="button" onClick={() => setTrail((t) => [...t, item.id])} style={{ flex: 1, textAlign: 'left', background: 'none', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--fg-strong)', cursor: 'pointer', fontSize: 14 }}>{item.label}</PlainButton>
                    {item.linkId && (
                      <Button type="button" aria-label={`Remove ${item.label}`} onClick={() => void doDetach(item.linkId!)} variant="ghost" size="sm"><X size={14} aria-hidden /></Button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {card.connected.length === 0 && card.attached.length === 0 && card.facts.length === 0 && (
            <p style={{ color: 'var(--fg-muted)' }}>Nothing is connected to this yet.</p>
          )}
          <section aria-label="Attach" style={{ marginTop: 16 }}>
            {!picking ? (
              <Button type="button" onClick={() => setPicking(true)} variant="ghost" size="sm">+ Attach</Button>
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                <label style={{ display: 'grid', gap: 4, fontSize: 12, color: 'var(--fg-muted)' }}>
                  Attach a task, document, media item…
                  <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name" size="sm" />
                </label>
                {candidates.length === 0 ? (
                  <p style={{ margin: 0, color: 'var(--fg-muted)', fontSize: 14 }}>{query.trim() ? 'Nothing matches.' : 'Nothing left to attach.'}</p>
                ) : (
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4 }}>
                    {candidates.map((c) => (
                      <li key={c.id}>
                        <PlainButton type="button" onClick={() => void doAttach(c.id)} style={{ width: '100%', textAlign: 'left', background: 'none', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', color: 'var(--fg-strong)', cursor: 'pointer', fontSize: 14 }}>
                          <span style={{ color: 'var(--fg-muted)', marginRight: 8 }}>{kindName(c.kind)}</span>{c.label}
                        </PlainButton>
                      </li>
                    ))}
                  </ul>
                )}
                <div><Button type="button" onClick={() => { setPicking(false); setQuery(''); }} variant="ghost" size="sm">Done</Button></div>
              </div>
            )}
          </section>
        </>
      )}
    </aside>,
    document.body,
  );
}
