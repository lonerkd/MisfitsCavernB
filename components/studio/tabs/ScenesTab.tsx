'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Clapperboard, FileText, PenLine, Plus, RefreshCw, X } from 'lucide-react';
import EmptyState from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { eraChoices, eraLabel, matchesEra, sortByEra } from '@/lib/studio/scene-era';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { CARD_COLORS } from '@/lib/scriptos/sceneVisuals';
import { scriptPickerLabel } from '@/lib/studio/script-picker';
import { studio, useSignedUrls, mediaSrc, type Media, type SceneRow, type ShotNote } from '@/lib/studio';
import { sceneCosts, sceneCostFact, type SceneCost } from '@/lib/studio/scene-cost';
import { useBreakdown } from '@/lib/breakdown';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { useStudio } from '../StudioContext';
import { StatusPill, ErrorBar, cx } from '../ui';
import { TabHeader } from '../TabHeader';
import { useRecordFind } from '../toolFind';
import { MediaThumbVisual } from '../media/MediaThumb';
import { MediaDetail } from '../media/MediaDetail';
import { MediaPicker } from '../media/MediaPicker';
import { ShotDesigner } from '../shots/ShotDesigner';
import { ScenePassport } from '../ScenePassport';
import { sceneLabel } from '@/lib/studio/scene-label';
import { postToSplit } from '@/lib/split/pane';
import { hashWithPrefix, sceneAnchor } from '@/lib/os/anchors';
import { useArriveAtAnchor } from '@/lib/hooks/useArriveAtAnchor';
import s from '../studio.module.css';
import { Skeleton } from '@/components/ui/Skeleton';
import { PlainButton } from '@/components/ui/PlainButton';

/**
 * The screenplay's scenes, each with its visual references, note and colour.
 * The list follows the script automatically; references and notes stay with a
 * scene through rewrites.
 */
export function ScenesTab() {
  const { project, userId, scripts, scriptsStatus, scriptId, setScriptId, scenes, omittedScenes, sceneSync, planShoot, media, mediaById, mediaByScene, links, followScene } = useStudio();
  const { shown: shownScenes } = useRecordFind(scenes.rows as unknown as Array<Record<string, unknown>>);

  // Linked split screen: bring the script's current scene into view.
  useEffect(() => {
    if (!followScene) return;
    document.getElementById(`scene-${followScene.sceneId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [followScene]);
  const [pickFor, setPickFor] = useState<SceneRow | null>(null);
  // A link to one scene (`#scene-<id>`) opens on that card once the list has drawn.
  const [linkedScene] = useState(() => hashWithPrefix('scene-'));
  useArriveAtAnchor(linkedScene ?? '', !!linkedScene && scenes.status !== 'loading' && scenes.rows.length > 0);

  // Era: the years and layer the reader found in the headings. A filter and an order, only offered when a scene has either.
  const [era, setEra] = useState('');
  const [byEra, setByEra] = useState(false);
  const eras = useMemo(() => eraChoices(scenes.rows), [scenes.rows]);
  const undated = useMemo(() => scenes.rows.filter((r) => matchesEra(r, 'none')).length, [scenes.rows]);
  const eraScenes = useMemo(() => {
    const kept = (shownScenes as unknown as typeof scenes.rows).filter((r) => matchesEra(r, era));
    return byEra ? sortByEra(kept) : kept;
  }, [shownScenes, scenes.rows, era, byEra]);

  // Which script line each shot came from ("Shot" margin notes). Re-read when shots come and go.
  const { shots } = useStudio();
  const [shotNotes, setShotNotes] = useState<Map<string, ShotNote>>(new Map());
  const shotCount = shots.rows.length;
  useEffect(() => {
    let alive = true;
    studio.listShotNotes(project.id)
      .then((rows) => { if (alive) setShotNotes(new Map(rows.map((n) => [n.routed_id, n]))); })
      .catch(() => { /* only a hint on the cards */ });
    return () => { alive = false; };
  }, [project.id, shotCount]);
  const [openId, setOpenId] = useState<string | null>(null);

  // What each scene costs, shown only to people who can read the budget (as in Money). Crew without it load no breakdown at all:
  // a null project id keeps useBreakdown idle. The costs are worked out once here, and each card reads its own.
  const caps = useMyCapabilities(project.id);
  const seesBudget = caps.can('budget.read');
  const bd = useBreakdown(seesBudget ? project.id : null);
  const costs = useMemo(() => (seesBudget && bd.status === 'ready' ? sceneCosts({
    scenes: scenes.rows.map((r) => ({ id: r.id, shoot_day: r.shoot_day ?? null })),
    categories: bd.categories.rows, elements: bd.elements.rows, tags: bd.tags.rows,
  }) : null), [seesBudget, bd.status, scenes.rows, bd.categories.rows, bd.elements.rows, bd.tags.rows]);

  const referenced = useMemo(() => {
    const ids = new Set<string>();
    mediaByScene.forEach((list) => list.forEach((id) => ids.add(id)));
    return Array.from(ids).map((id) => mediaById.get(id)).filter(Boolean) as Media[];
  }, [mediaByScene, mediaById]);
  const signed = useSignedUrls(referenced.map((m) => (m.kind === 'image' || m.kind === 'video' ? m.storage_path : null)));

  const pill = sceneSync.state === 'syncing'
    ? <StatusPill tone="busy">Reading the script…</StatusPill>
    : sceneSync.state === 'error'
      ? <StatusPill tone="error" title={sceneSync.error ?? undefined}>Couldn’t read the script</StatusPill>
      : sceneSync.state === 'synced'
        ? <StatusPill tone="ok">In step with the script · {scenes.rows.length} scene{scenes.rows.length === 1 ? '' : 's'}</StatusPill>
        : null;

  if (scriptsStatus === 'ready' && scripts.length === 0) {
    return (
      <section>
        <TabHeader title="Scenes" tool={{ icon: <Clapperboard size={16} />, eyebrow: 'Studio', purpose: 'Every scene in the script, with its references, shots and records.' }} />
        <EmptyState
          icon={<Clapperboard size={28} />}
          title="No screenplay in this project yet"
          subtitle="Write it in the script — scenes appear here."
          action={<Link href="/editor" className={s.btnPrimary}><PenLine size={12} /> Open ScriptOS</Link>}
        />
      </section>
    );
  }

  return (
    <section aria-labelledby="scenes-title">
      <TabHeader
        id="scenes-title"
        title="Scenes"
        tool={{ icon: <Clapperboard size={16} />, eyebrow: 'Studio', purpose: 'Every scene in the script, with its references, shots and records.' }}
        actions={
          <>
            {scripts.length > 1 && (
              <label className={s.row} style={{ gap: 6 }}>
                <span className={s.srOnly}>Script</span>
                {/* Picking a script here opens it in the editor pane too (identity sync, linked or not). Only the picker posts: following the editor's script switch must never echo back. */}
                <Select size="sm" style={{ width: 'auto' }} value={scriptId ?? ''} onChange={(e) => { setScriptId(e.target.value); postToSplit({ type: 'open-script', scriptId: e.target.value }); }}>
                  {scripts.map((sc) => <option key={sc.id} value={sc.id}>{scriptPickerLabel(sc, scripts)}</option>)}
                </Select>
              </label>
            )}
            {scriptId && <Link href={`/editor?script=${scriptId}`} className={s.btn}><PenLine size={12} /> Open in ScriptOS</Link>}
          </>
        }
      />

      <div className={s.toolbar}>
        <div className={s.row} style={{ flexWrap: 'wrap' }}>
          {pill}
          <Button type="button" variant="ghost" size="sm" onClick={() => void sceneSync.run()} disabled={sceneSync.state === 'syncing'} style={{ whiteSpace: 'nowrap' }}>
            <RefreshCw size={12} /> Re-read
          </Button>
          {eras.length > 0 && (
            <>
              <label className={s.row} style={{ gap: 6 }}>
                <span className={s.srOnly}>Era</span>
                <Select size="sm" style={{ width: 'auto' }} value={era} onChange={(e) => setEra(e.target.value)}>
                  <option value="">All eras</option>
                  {eras.map((c) => <option key={c.key} value={c.key}>{c.label} ({c.count})</option>)}
                  {undated > 0 && <option value="none">No era ({undated})</option>}
                </Select>
              </label>
              <Button type="button" variant={byEra ? 'primary' : 'ghost'} size="sm" aria-pressed={byEra} onClick={() => setByEra((v) => !v)}>
                Sort by era
              </Button>
            </>
          )}
        </div>
      </div>

      {sceneSync.state === 'error' && <ErrorBar message={sceneSync.error ?? 'Could not read the script'} onRetry={() => void sceneSync.run()} />}
      {scenes.status === 'error' && <ErrorBar message={scenes.error ?? 'Could not load scenes'} onRetry={() => void scenes.reload()} />}

      {scenes.status === 'loading' || (scenes.rows.length === 0 && sceneSync.state === 'syncing') ? (
        <div className={s.sceneList} aria-busy="true">
          {[0, 1, 2].map((i) => <Skeleton key={i} height={120} radius="md" />)}
        </div>
      ) : scenes.rows.length === 0 ? (
        <EmptyState
          icon={<Clapperboard size={28} />}
          title={planShoot ? 'This script has no sections yet' : 'This script has no scene headings yet'}
          subtitle={planShoot ? 'Plan the shoot makes one scene of each block of text, so the breakdown and the schedule work as they do for a screenplay.' : 'Start a scene with INT. or EXT.'}
          action={planShoot
            ? <Button variant="primary" size="sm" onClick={() => void planShoot()}><Clapperboard aria-hidden /> Plan the shoot</Button>
            : scriptId ? <Link href={`/editor?view=write&script=${scriptId}`} className={s.btnPrimary}><PenLine size={12} /> Write a scene</Link> : undefined}
        />
      ) : (
        <div className={s.sceneList}>
          {eraScenes.length === 0 && <p className={s.sceneMeta}>No scene matches that era.</p>}
          {eraScenes.map((sc) => (
            <SceneCard
              key={sc.id}
              scene={sc}
              refs={(mediaByScene.get(sc.id) ?? []).map((id) => mediaById.get(id)).filter(Boolean) as Media[]}
              signed={signed}
              onOpen={setOpenId}
              onAdd={() => setPickFor(sc)}
              shotNotes={shotNotes}
              cost={costs?.byScene.get(sc.id) ?? null}
            />
          ))}
        </div>
      )}

      {omittedScenes.rows.length > 0 && (
        <section className={s.panel} style={{ padding: 12, marginTop: 12 }} aria-label="Omitted scenes" data-testid="omitted-scenes">
          <p className={s.hint} style={{ margin: '0 0 6px' }}><strong>Omitted</strong> · cut from the locked script. They keep their numbers, so nothing renumbers, and they are out of the schedule and the call sheets.</p>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {omittedScenes.rows.map((sc) => (
              <li key={sc.id} style={{ display: 'flex', gap: 10, alignItems: 'baseline', fontSize: 13 }}>
                <strong style={{ minWidth: 40, fontFamily: 'var(--mono)' }}>{sceneLabel(sc)}</strong>
                <span style={{ letterSpacing: '0.06em', fontWeight: 600 }}>OMITTED</span>
                <span className={s.hint} style={{ textDecoration: 'line-through' }}>{sc.heading ?? sc.title}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {pickFor && (
        <MediaPicker
          title={`References for ${sceneLabel(pickFor)}. ${pickFor.heading ?? pickFor.title}`}
          projectId={project.id}
          userId={userId}
          media={media}
          excludeIds={new Set(mediaByScene.get(pickFor.id) ?? [])}
          onPick={async (ids) => {
            for (const id of ids) links.upsertLocal(await studio.linkMedia(project.id, userId, pickFor.id, id));
          }}
          onClose={() => setPickFor(null)}
        />
      )}
      {openId && <MediaDetail mediaId={openId} onClose={() => setOpenId(null)} />}
    </section>
  );
}

/** `cost` is null when the card must not show a cost (no budget read, the breakdown still loading or failed). */
function SceneCard({ scene, refs, signed, onOpen, onAdd, shotNotes, cost }: { scene: SceneRow; refs: Media[]; signed: Record<string, string>; onOpen: (id: string) => void; onAdd: () => void; shotNotes: Map<string, ShotNote>; cost: SceneCost | null }) {
  const fact = cost ? sceneCostFact(cost) : null;
  const { project, userId, scenes, links, postNotes, followScene, openInScript, castOf, doubtfulSceneOrdinals } = useStudio();
  const following = followScene?.sceneId === scene.id;
  const openPostNotes = postNotes.rows.filter((n) => n.scene_id === scene.id && !n.resolved_at).length;
  const { toast } = useToast();
  const [note, setNote] = useState(scene.note ?? '');
  const [noteState, setNoteState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const editing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Teammates' edits arrive live; don't overwrite what's being typed here.
  useEffect(() => { if (!editing.current) setNote(scene.note ?? ''); }, [scene.note]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const update = async (patch: Partial<Pick<SceneRow, 'note' | 'color'>>) => {
    const origin = undoOrigin();
    const before: Partial<Pick<SceneRow, 'note' | 'color'>> = {};
    if ('color' in patch) before.color = scene.color;
    if ('note' in patch) before.note = scene.note;
    try {
      scenes.upsertLocal(await studio.updateScene(scene.id, patch));
      pushUndo('color' in patch ? `Changed scene ${sceneLabel(scene)}'s colour` : `Edited scene ${sceneLabel(scene)}'s note`, async () => { scenes.upsertLocal(await studio.updateScene(scene.id, before)); }, origin, undefined, async () => { scenes.upsertLocal(await studio.updateScene(scene.id, patch)); });
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save', 'error');
      return false;
    }
  };

  const saveNote = async (value: string) => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if ((value.trim() || null) === (scene.note || null)) return;
    setNoteState('saving');
    const ok = await update({ note: value.trim() || null });
    setNoteState(ok ? 'saved' : 'idle');
  };

  const unlink = async (mediaId: string) => {
    const origin = undoOrigin();
    try {
      await studio.unlinkMedia(scene.id, mediaId);
      links.removeLocal(`${scene.id}:${mediaId}`);
      pushUndo(`Unlinked a reference from scene ${sceneLabel(scene)}`, async () => { links.upsertLocal(await studio.linkMedia(project.id, userId, scene.id, mediaId)); }, origin, undefined, async () => { await studio.unlinkMedia(scene.id, mediaId); links.removeLocal(`${scene.id}:${mediaId}`); });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not unlink', 'error');
    }
  };

  const meta = [scene.time_of_day, eraLabel(scene), castOf(scene).join(', '), scene.est_duration].filter(Boolean).join(' · ');
  return (
    <article id={sceneAnchor(scene.id)} style={{ scrollMarginTop: 72 }} className={cx(s.scene, following && s.sceneFollow)} aria-label={`Scene ${sceneLabel(scene)}: ${scene.heading ?? scene.title}`} aria-current={following ? 'location' : undefined}>
      <div className={s.sceneBar} style={scene.color ? { background: scene.color } : undefined} />
      <div className={s.sceneNum}>{sceneLabel(scene)}</div>
      <div className={s.sceneMain}>
        <div className={s.sceneHead}>
          <div style={{ minWidth: 0 }}>
            <div className={s.sceneHeading}>{scene.heading ?? scene.title}</div>
            {meta && <div className={s.sceneMeta}>{meta}</div>}
            {fact && (
              <div className={s.sceneMeta} title={fact.detail || undefined}>
                <span>Cost {fact.value}</span>
                {fact.detail && <span className={s.srOnly}>. {fact.detail}</span>}
              </div>
            )}
            {openPostNotes > 0 && <div className={s.sceneMeta} style={{ color: 'var(--warn)' }}>{openPostNotes} open post note{openPostNotes === 1 ? '' : 's'} — see Post</div>}
            <ScenePassport sceneId={scene.id} compact />
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => openInScript(scene)} aria-label={`In script — open scene ${scene.scene_number}`}>
            <FileText size={12} aria-hidden /> In script
          </Button>
          <div className={s.swatches} role="group" aria-label="Scene colour">
            {CARD_COLORS.map((c) => (
              <PlainButton
                key={c}
                type="button"
                className={cx(s.swatch, scene.color === c && s.swatchOn)}
                style={{ background: c }}
                aria-label={`Colour ${c}`}
                aria-pressed={scene.color === c}
                onClick={() => void update({ color: scene.color === c ? null : c })}
              />
            ))}
          </div>
        </div>

        <div className={s.refs}>
          {refs.map((m) => (
            <div key={m.id} className={s.ref}>
              <PlainButton type="button" className={s.refOpen} onClick={() => onOpen(m.id)} aria-label={`Open ${m.title || 'reference'}`} title={m.title}>
                <MediaThumbVisual media={m} src={mediaSrc(m, signed)} />
              </PlainButton>
              <PlainButton type="button" className={s.refRemove} onClick={() => void unlink(m.id)} aria-label={`Unlink ${m.title || 'reference'}`}><X size={12} /></PlainButton>
            </div>
          ))}
          <Button type="button" variant="ghost" size="sm" onClick={onAdd}>
            <Plus size={14} /> Reference
          </Button>
        </div>

<ShotDesigner scene={scene} notes={shotNotes} doubtful={scene.ordinal != null && doubtfulSceneOrdinals.has(scene.ordinal)} />

        <label>
          <span className={s.srOnly}>Scene note</span>
          <Textarea
            rows={1}
            maxLength={5000}
            placeholder="Note for this scene — intent, tone, what the references are for"
            value={note}
            onFocus={() => { editing.current = true; }}
            onChange={(e) => {
              const v = e.target.value;
              setNote(v);
              setNoteState('idle');
              if (timer.current) clearTimeout(timer.current);
              timer.current = setTimeout(() => void saveNote(v), 900);
            }}
            onBlur={(e) => { editing.current = false; void saveNote(e.target.value); }}
          />
        </label>
        {noteState !== 'idle' && <span className={s.hint} aria-live="polite">{noteState === 'saving' ? 'Saving…' : 'Saved'}</span>}
      </div>
    </article>
  );
}
