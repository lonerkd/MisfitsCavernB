'use client';

import { undoableDelete } from '@/lib/os/undo-rows';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioWaveform, CheckCircle2, Circle, FileText, Film, ListChecks, Lock, Music2, Palette, Plus, ScrollText, Send, Sparkles, Trash2, Unlock, X } from 'lucide-react';
import { lazyPanel } from '@/components/ui/lazyPanel';
import EmptyState from '@/components/ui/EmptyState';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { getProjectTeam } from '@/lib/supabase/crew-management';
import {
  studio, usePostItems, useSignedUrls, classifyUrl,
  POST_DEPARTMENTS, POST_DEPT_LABEL, POST_STATUSES,
  type PostCut, type PostDepartment, type PostItem, type PostNote, type PostStatus,
} from '@/lib/studio';
import { formatTimecode, parseTimecode } from '@/lib/studio/timecode';
import { useStudio } from '../StudioContext';
import { ToolGuidance } from '@/components/guides/ToolGuidance';
import { CutPlayer, type CutPlayerHandle } from '../post/CutPlayer';
import { CutScript, type LinePick } from '../post/CutScript';
import { PaperEdit } from '../post/PaperEdit';
import { ErrorBar, cx } from '../ui';
import { TabHeader } from '../TabHeader';
import { StudioBriefAsk } from '../StudioBriefAsk';
import { ToolFindProvider, ToolHereContext, useRecordFind } from '../toolFind';
import { ToolActionsContext, UnderTabHeaderContext } from '../ToolHeader';
import { recordKindOfView } from '@/lib/studio/records-print';
import s from '../studio.module.css';
import { PanelLoading } from '@/components/ui/Loading';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { Select } from '@/components/ui/Select';
import { FilterBar } from '@/components/ui/FilterBar';
import { TabStrip } from '@/components/ui/TabStrip';
import { usePackShape } from '../StudioSections';
import { sectionLabel, shapeShows, toolLabel } from '@/lib/os/studio-sections';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { useSearchParam } from '@/lib/hooks/useSearchParam';
import { PRODUCTION_VIEW_LABELS, type Place, type PostToolView } from '@/lib/os/progress';
import { FinishingPath } from '../post/FinishingPath';
import { CUT_KINDS, CUT_KIND_LABEL, cutKindOf, groupCuts, lineageLabel, type CutKind } from '@/lib/studio/cuts';
import { DELIVERABLE_KEYS, FINISH_STEPS } from '@/lib/os/finish';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { IconButton } from '@/components/ui/IconButton';
import { Textarea } from '@/components/ui/Textarea';
import { PlainButton } from '@/components/ui/PlainButton';

type View = 'review' | 'paper' | 'pipeline';

// The tools that feed post (lib/os/progress.ts, POST_VIEWS): built as Production views, opened here beside the cut and the
// finishing path that reads them. Each loads when it is opened.
const toolLoading = () => <PanelLoading />;
const EditorialView = lazyPanel(() => import('../production/EditorialView').then((m) => m.EditorialView), { loading: toolLoading });
const SpottingView = lazyPanel(() => import('../production/SpottingView').then((m) => m.SpottingView), { loading: toolLoading });
const CuesView = lazyPanel(() => import('../production/CuesView').then((m) => m.CuesView), { loading: toolLoading });
const VfxView = lazyPanel(() => import('../production/VfxView').then((m) => m.VfxView), { loading: toolLoading });
const ColourView = lazyPanel(() => import('../production/ColourView').then((m) => m.ColourView), { loading: toolLoading });
const TitlesView = lazyPanel(() => import('../production/TitlesView').then((m) => m.TitlesView), { loading: toolLoading });
const PrintRecordsButton = lazyPanel(() => import('../production/PrintRecordsButton').then((m) => m.PrintRecordsButton), { loading: () => null });
/** In the order the work arrives: the shoot handed to the editor, then sound, music and VFX. */
export const POST_TOOLS: Array<{ id: PostToolView; icon: React.ReactNode }> = [
  { id: 'editorial', icon: <Send size={12} /> },
  { id: 'spotting', icon: <AudioWaveform size={12} /> },
  { id: 'cues', icon: <Music2 size={12} /> },
  { id: 'vfx', icon: <Sparkles size={12} /> },
  { id: 'colour', icon: <Palette size={12} /> },
  { id: 'titles', icon: <ScrollText size={12} /> },
];
const DEPT_LABEL = POST_DEPT_LABEL;
const STATUS_LABEL: Record<PostStatus, string> = { todo: 'To do', in_progress: 'In progress', review: 'In review', done: 'Done' };

/** People on the project: the owner and the crew (for assigning post work). */
function useProjectPeople(projectId: string, ownerId: string | undefined) {
  const [people, setPeople] = useState<Array<{ id: string; username: string }>>([]);
  useEffect(() => {
    let on = true;
    // The assignee list; without it, post work can still be added unassigned.
    getProjectTeam(projectId, ownerId).then(
      (team) => { if (on) setPeople(team.map((m) => ({ id: m.id, username: m.name }))); },
      (e) => console.error('Could not load the people on this project:', e),
    );
    return () => { on = false; };
  }, [projectId, ownerId]);
  return people;
}

/**
 * Post-production: review cuts with timecoded notes tied to scenes and
 * departments, and run the post pipeline and deliverables to delivery.
 */
export function PostTab({ onNavigate, tool = null, onTool }: { onNavigate?: (place: Place) => boolean; tool?: PostToolView | null; onTool?: (tool: PostToolView | null) => void } = {}) {
  // The project's pack shape: the post tools it shows and its words for them (creative core B).
  const pack = usePackShape();
  // A link can open the tab on the finishing path (?section=pipeline, from a milestone's Go).
  const section = useSearchParam('section');
  const [view, setViewRaw] = useState<View>(section === 'pipeline' ? 'pipeline' : section === 'paper' ? 'paper' : 'review');
  useOnChange(section, (next) => { if (next === 'pipeline' || next === 'review' || next === 'paper') setViewRaw(next); });
  const setView = (v: View) => {
    setViewRaw(v);
    // Leaving a post tool for the cut or the path drops it from the address.
    if (tool) onTool?.(null);
    // Choosing a view by hand drops the link's section, so the next Go to the path is a change again.
    if (section) { const url = new URL(window.location.href); url.searchParams.delete('section'); window.history.replaceState(null, '', url); }
  };
  // A link to a moment of a cut (?cut=&t=, e.g. from a note in the script's margin).
  const [deepLink] = useState(() => {
    if (typeof window === 'undefined') return null;
    const q = new URLSearchParams(window.location.search);
    const cut = q.get('cut');
    const t = Number(q.get('t'));
    return cut ? { cut, t: Number.isFinite(t) && t >= 0 ? t : null } : null;
  });
  return (
    <section aria-labelledby="post-title">
      <TabHeader id="post-title" title={sectionLabel('post', pack)} tool={{ icon: <Film size={16} />, eyebrow: 'Studio', purpose: shapeShows(pack, 'post:review') ? 'Review cuts with timecoded notes, run the post pipeline to delivery, and the tools that feed it: the editor\'s handoff, sound spotting, music cues and VFX.' : 'The finishing path: every step between the work and the finished thing, in order.' }} />
      <StudioBriefAsk place="post" />
      <ToolGuidance tab="post" />
      <TabStrip
        label="Post views"
        value={tool ?? view}
        className={s.narrowOnly}
        style={{ marginBottom: 24 }}
        onChange={(v) => {
          if (v === 'review' || v === 'paper' || v === 'pipeline') setView(v);
          else onTool?.(v as PostToolView);
        }}
        options={[
          { value: 'review', label: <><Film size={12} /> {toolLabel('post:review', 'Cut review', pack)}</> },
          { value: 'paper', label: <><FileText size={12} /> {toolLabel('post:paper', 'Paper edit', pack)}</> },
          { value: 'pipeline', label: <><ListChecks size={12} /> {toolLabel('post:pipeline', 'Finishing path', pack)}</> },
          ...(onTool ? POST_TOOLS.map((t) => ({ value: t.id, label: <>{t.icon} {toolLabel(`post:${t.id}`, PRODUCTION_VIEW_LABELS[t.id], pack)}</> })) : []),
        ].filter((o) => shapeShows(pack, `post:${o.value}`))}
      />
      <UnderTabHeaderContext.Provider value>
      {tool ? (
        <ToolHereContext.Provider value={`production:${tool}`}>
          <ToolFindProvider key={tool}>
            <ToolActionsContext.Provider value={recordKindOfView(tool) ? <PrintRecordsButton kind={recordKindOfView(tool)!} /> : null}>
              {tool === 'editorial' && <EditorialView />}
              {tool === 'spotting' && <SpottingView />}
              {tool === 'cues' && <CuesView />}
              {tool === 'vfx' && <VfxView />}
              {tool === 'colour' && <ColourView />}
              {tool === 'titles' && <TitlesView />}
            </ToolActionsContext.Provider>
          </ToolFindProvider>
        </ToolHereContext.Provider>
      ) : view === 'review' ? <ReviewView deepLink={deepLink} /> : view === 'paper' ? <PaperEdit /> : <PipelineView onNavigate={onNavigate} />}
      </UnderTabHeaderContext.Provider>
    </section>
  );
}

// ── Cut review ───────────────────────────────────────────────────────────────

function ReviewView({ deepLink }: { deepLink: { cut: string; t: number | null } | null }) {
  const { project, userId, isOwner, cuts, postNotes, media, mediaById, scenes, sceneLines } = useStudio();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [cutId, setCutId] = useState<string | null>(deepLink?.cut ?? null);
  const cut = cuts.rows.find((c) => c.id === cutId) ?? cuts.rows[0] ?? null;
  const player = useRef<CutPlayerHandle>(null);
  const [live, setLive] = useState(false);
  const onLive = useCallback((v: boolean) => setLive(v), []);
  // Seek to the linked moment once the player can take it.
  const pendingSeek = useRef(deepLink?.t ?? null);
  useEffect(() => {
    if (!live || pendingSeek.current == null || cut?.id !== deepLink?.cut) return;
    const t = pendingSeek.current;
    pendingSeek.current = null;
    window.setTimeout(() => player.current?.seek(t), 300);
  }, [live, cut?.id, deepLink?.cut]);

  // What the next note is about: the line picked in the script, else the scene shown.
  const [picked, setPicked] = useState<LinePick | null>(null);
  const [shownScene, setShownScene] = useState<string | null>(null);
  const onShown = useCallback((id: string | null) => setShownScene(id), []);
  useOnChange(cut?.id, () => setPicked(null));

  const videos = useMemo(() => media.rows.filter((m) => m.kind === 'video'), [media.rows]);
  const cutMedia = cut?.media_id ? mediaById.get(cut.media_id) : undefined;
  const signed = useSignedUrls([cutMedia?.storage_path]);

  // Add a cut
  const [title, setTitle] = useState('');
  const [source, setSource] = useState('');
  const [kind, setKind] = useState<CutKind>('rough');
  const [parentId, setParentId] = useState('');
  const [deliverableKey, setDeliverableKey] = useState('');
  const addCut = async () => {
    const t = title.trim() || `Cut ${cuts.rows.length + 1}`;
    const isMedia = source.startsWith('media:');
    if (!isMedia && !classifyUrl(source)) { toast('Paste a link to the cut (YouTube, Vimeo, Google Drive…) or pick a library video', 'error'); return; }
    try {
      const row = await studio.addCut(project.id, t, isMedia ? { media_id: source.slice(6) } : { url: source.trim() }, { kind, parent_cut_id: parentId || null, deliverable_key: deliverableKey || null });
      cuts.upsertLocal(row); setCutId(row.id); setTitle(''); setSource(''); setParentId(''); setDeliverableKey('');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not add the cut', 'error'); }
  };
  const removeCut = async (c: PostCut) => {
    if (!await confirm({ title: 'Delete this cut?', message: `“${c.title}” and all of its notes will be deleted. Ctrl/⌘ Z brings it back.`, confirmLabel: 'Delete' })) return;
    try {
      await undoableDelete({ label: `Deleted the cut “${c.title}”`, sources: [{ table: 'post_cuts', column: 'id', value: c.id }, { table: 'post_notes', column: 'cut_id', value: c.id }],
        remove: () => studio.deleteCut(c.id), after: () => Promise.all([cuts.reload(), postNotes.reload()]), redoAfter: () => { cuts.removeLocal(c.id); setCutId((cur) => (cur === c.id ? null : cur)); return postNotes.reload(); } });
      cuts.removeLocal(c.id); if (cutId === c.id) setCutId(null);
    }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not delete the cut', 'error'); }
  };

  const toggleLock = async (c: PostCut) => {
    const locking = !c.locked_at;
    if (locking && !await confirm({ title: 'Lock this cut?', message: `“${c.title}” will be frozen: no edits, no delete and no new notes on it (notes go on the next cut). You can unlock it later.`, confirmLabel: 'Lock' })) return;
    try { cuts.upsertLocal(await studio.setCutLocked(c.id, locking)); toast(locking ? `${c.title} is locked` : `${c.title} is unlocked`, 'success'); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not change the lock', 'error'); }
  };

  const nameCut = async (c: PostCut, patch: { kind?: string; parent_cut_id?: string | null; deliverable_key?: string | null }) => {
    try { cuts.upsertLocal(await studio.updateCut(c.id, patch)); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not name the cut', 'error'); }
  };

  const notes = postNotes.rows.filter((n) => n.cut_id === cut?.id);

  return (
    <div className={s.postLayout}>
      <section className={s.panel} aria-label="Cuts">
        <div className={s.panelTitle}><Film size={14} /> Cuts · {cuts.rows.length}</div>
        {cuts.status === 'error' && <ErrorBar message={cuts.error ?? 'Could not load cuts'} onRetry={() => void cuts.reload()} />}
        <div className={s.stack} style={{ gap: 6 }}>
          {groupCuts(cuts.rows).map((group) => (
            <div key={group.kind} className={s.stack} style={{ gap: 6 }}>
              <div className={s.hint} aria-label={`${group.label} group`}>{group.label} · {group.cuts.length}</div>
              {group.cuts.map((c) => {
                const open = postNotes.rows.filter((n) => n.cut_id === c.id && !n.resolved_at).length;
                const lineage = lineageLabel(c, cuts.rows);
                const deliverable = c.deliverable_key ? FINISH_STEPS[c.deliverable_key as keyof typeof FINISH_STEPS]?.label : null;
                return (
                  <div key={c.id} className={cx(s.cutRow, c.id === cut?.id && s.cutRowOn)}>
                    <PlainButton type="button" className={s.cutPick} onClick={() => setCutId(c.id)} aria-pressed={c.id === cut?.id}>
                      <span className={s.cutTitle}>{c.locked_at && <Lock size={12} aria-label="Locked" style={{ marginRight: 4 }} />}{c.title}</span>
                      <span className={s.hint}>{new Date(c.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {open} open note{open === 1 ? '' : 's'}{lineage ? ` · ${lineage}` : ''}{deliverable ? ` · for ${deliverable}` : ''}</span>
                    </PlainButton>
                    {isOwner && (
                      <IconButton size="sm" onClick={() => void toggleLock(c)} label={c.locked_at ? `Unlock cut ${c.title}` : `Lock cut ${c.title}`}>{c.locked_at ? <Unlock size={12} aria-hidden /> : <Lock size={12} aria-hidden />}</IconButton>
                    )}
                    {!c.locked_at && (c.created_by === userId || isOwner) && (
                      <IconButton size="sm" tone="danger" onClick={() => void removeCut(c)} label={`Delete cut ${c.title}`}><Trash2 size={12} aria-hidden /></IconButton>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {cut && !cut.locked_at && (
          <div className={s.stack} style={{ gap: 6, marginTop: 12 }}>
            <div className={s.hint}>Name this cut</div>
            <Select size="sm" aria-label="Kind of this cut" value={cutKindOf(cut.kind)} onChange={(e) => void nameCut(cut, { kind: e.target.value })}>
              {CUT_KINDS.map((k) => <option key={k} value={k}>{CUT_KIND_LABEL[k]}</option>)}
            </Select>
            <Select size="sm" aria-label="Cut this one came from" value={cut.parent_cut_id ?? ''} onChange={(e) => void nameCut(cut, { parent_cut_id: e.target.value || null })}>
              <option value="">Came from: nothing named</option>
              {cuts.rows.filter((c) => c.id !== cut.id).map((c) => <option key={c.id} value={c.id}>From {c.title}</option>)}
            </Select>
            <Select size="sm" aria-label="Deliverable this cut satisfies" value={cut.deliverable_key ?? ''} onChange={(e) => void nameCut(cut, { deliverable_key: e.target.value || null })}>
              <option value="">Satisfies: no deliverable</option>
              {DELIVERABLE_KEYS.map((k) => <option key={k} value={k}>{FINISH_STEPS[k].label}</option>)}
            </Select>
          </div>
        )}
        <div className={s.stack} style={{ gap: 6, marginTop: 14 }}>
          <label className={s.srOnly} htmlFor="cut-title">Cut name</label>
          <Input id="cut-title" size="sm" placeholder="Cut name — e.g. “Rough cut v2”" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
          <label className={s.srOnly} htmlFor="cut-source">Cut link or library video</label>
          <Input id="cut-source" size="sm" placeholder="Link: YouTube, Vimeo, Google Drive…" value={source.startsWith('media:') ? '' : source} onChange={(e) => setSource(e.target.value)} disabled={source.startsWith('media:')} />
          {videos.length > 0 && (
            <Select size="sm" aria-label="Or a video from the library" value={source.startsWith('media:') ? source : ''} onChange={(e) => setSource(e.target.value)}>
              <option value="">…or a video from the library</option>
              {videos.map((v) => <option key={v.id} value={`media:${v.id}`}>{v.title || 'Untitled video'}</option>)}
            </Select>
          )}
          <Select size="sm" aria-label="Kind of the new cut" value={kind} onChange={(e) => setKind(e.target.value as CutKind)}>
            {CUT_KINDS.map((k) => <option key={k} value={k}>{CUT_KIND_LABEL[k]}</option>)}
          </Select>
          {cuts.rows.length > 0 && (
            <Select size="sm" aria-label="Cut the new one came from" value={parentId} onChange={(e) => setParentId(e.target.value)}>
              <option value="">Came from: nothing named</option>
              {cuts.rows.map((c) => <option key={c.id} value={c.id}>From {c.title}</option>)}
            </Select>
          )}
          <Select size="sm" aria-label="Deliverable the new cut satisfies" value={deliverableKey} onChange={(e) => setDeliverableKey(e.target.value)}>
            <option value="">Satisfies: no deliverable</option>
            {DELIVERABLE_KEYS.map((k) => <option key={k} value={k}>{FINISH_STEPS[k].label}</option>)}
          </Select>
          <Button type="button" variant="primary" size="sm" onClick={() => void addCut()} disabled={!source.trim()}><Plus size={12} /> Add cut</Button>
        </div>
      </section>

      <div className={s.stack}>
        {!cut ? (
          <EmptyState icon={<Film size={26} />} title="No cuts yet" subtitle="Add a cut to leave timecoded notes on it." />
        ) : (
          <>
            <div className={s.cutWithScript}>
              <div className={s.cutStage}>
                <CutPlayer ref={player} cut={cut} media={cutMedia} fileUrl={cutMedia?.storage_path ? signed[cutMedia.storage_path] : null} onLive={onLive} />
              </div>
              <CutScript scenes={scenes.rows} sceneLines={sceneLines} notes={notes} player={player} live={live}
                picked={picked} onPick={(p) => setPicked((cur) => (cur?.sceneId === p.sceneId && cur.offset === p.offset ? null : p))} onShown={onShown} />
            </div>
            {cut.locked_at
              ? <p className={s.hint} role="status">This cut is locked, so it takes no new notes. Put them on the next cut.</p>
              : <NoteComposer cutId={cut.id} live={live} player={player} scenes={scenes.rows} picked={picked} shownScene={shownScene} onAdded={() => setPicked(null)} onUnpick={() => setPicked(null)} />}
            <NoteList notes={notes} player={player} />
          </>
        )}
      </div>
    </div>
  );
}

function NoteComposer({ cutId, live, player, scenes, picked, shownScene, onAdded, onUnpick }: {
  cutId: string; live: boolean; player: React.RefObject<CutPlayerHandle | null>;
  scenes: Array<{ id: string; scene_number: number; heading: string | null; title: string }>;
  picked: LinePick | null; shownScene: string | null; onAdded: () => void; onUnpick: () => void;
}) {
  const { project, postNotes } = useStudio();
  const { toast } = useToast();
  const [at, setAt] = useState('');
  const [dept, setDept] = useState<PostDepartment>('edit');
  const [loose, setLoose] = useState(false);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  // Untying applies to the scene it was untied from.
  useOnChange(shownScene, () => setLoose(false));
  useOnChange(picked, () => setLoose(false));
  const sceneId = picked?.sceneId ?? (loose ? null : shownScene);
  const scene = scenes.find((sc) => sc.id === sceneId);

  const now = () => { const t = player.current?.time(); if (t != null) setAt(formatTimecode(t)); };
  const add = async () => {
    const text = body.trim();
    if (!text) return;
    const fromPlayer = at.trim() ? null : player.current?.time();
    const seconds = at.trim() ? parseTimecode(at) : fromPlayer ?? null;
    if (seconds == null) { toast(live ? 'Enter a timecode like 1:23' : 'Enter a timecode like 1:23 (this player can’t report its position)', 'error'); return; }
    setBusy(true);
    try {
      postNotes.upsertLocal(await studio.addPostNote({
        project_id: project.id, cut_id: cutId, at_seconds: seconds, department: dept, body: text, scene_id: sceneId || null,
        line_offset: picked ? picked.offset : null, line_text: picked ? picked.text.slice(0, 1000) : null,
      }));
      setBody(''); setAt(''); onAdded();
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not add the note', 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className={s.panel}>
      <div className={s.noteForm}>
        <div className={s.row} style={{ gap: 6 }}>
          <label className={s.srOnly} htmlFor="note-at">Timecode</label>
          <Input id="note-at" size="sm" className={s.mono} style={{ width: 92 }} placeholder={live ? 'now' : '0:00'} value={at} onChange={(e) => setAt(e.target.value)} />
          <Button type="button" variant="ghost" size="sm" onClick={now} disabled={!live} title={live ? 'Use the player’s current position' : 'This player can’t report its position — type the timecode'}>Now</Button>
        </div>
        <Select size="sm" aria-label="Department" value={dept} onChange={(e) => setDept(e.target.value as PostDepartment)}>
          {POST_DEPARTMENTS.map((d) => <option key={d} value={d}>{DEPT_LABEL[d]}</option>)}
        </Select>
        <div className={s.noteTie} aria-live="polite">
          {picked && scene ? (
            <>
              <span className={s.hint}>On Sc {scene.scene_number} ·</span>
              <q className={s.noteLine}>{picked.text}</q>
              <IconButton size="sm" onClick={onUnpick} label="Unpin the line"><X size={12} aria-hidden /></IconButton>
            </>
          ) : scene ? (
            <>
              <span className={s.hint}>About Sc {scene.scene_number} · {scene.heading ?? scene.title} — pick a line in the script to be exact</span>
              <IconButton size="sm" onClick={() => setLoose(true)} label="Not about this scene"><X size={12} aria-hidden /></IconButton>
            </>
          ) : (
            <span className={s.hint}>Not tied to a scene</span>
          )}
        </div>
      </div>
      <div className={s.row} style={{ marginTop: 8, alignItems: 'stretch' }}>
        <label className={s.srOnly} htmlFor="note-body">Note</label>
        <Textarea
          id="note-body" rows={2} maxLength={4000} style={{ flex: 1 }}
          placeholder={live ? 'Note at the current moment — Enter to add' : 'Note — Enter to add'}
          value={body} onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void add(); } }}
        />
        <Button type="button" variant="primary" size="sm" onClick={() => void add()} disabled={busy || !body.trim()}><Plus size={12} /> Note</Button>
      </div>
    </div>
  );
}

function NoteList({ notes, player }: { notes: PostNote[]; player: React.RefObject<CutPlayerHandle | null> }) {
  const { userId, isOwner, postNotes, scenes, openInScript } = useStudio();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [show, setShow] = useState<'open' | 'all'>('open');
  const [dept, setDept] = useState<PostDepartment | ''>('');
  const sceneById = useMemo(() => new Map(scenes.rows.map((sc) => [sc.id, sc])), [scenes.rows]);
  const { shown: foundNotes } = useRecordFind(notes as unknown as Array<Record<string, unknown>>);
  const list = (foundNotes as unknown as PostNote[]).filter((n) => (show === 'all' || !n.resolved_at) && (!dept || n.department === dept));
  const open = notes.filter((n) => !n.resolved_at).length;

  const toggle = async (n: PostNote) => {
    const origin = undoOrigin();
    const wasResolved = !!n.resolved_at;
    try {
      postNotes.upsertLocal(await studio.setPostNoteResolved(n.id, userId, !wasResolved));
      pushUndo(wasResolved ? 'Reopened a note' : 'Resolved a note', async () => { postNotes.upsertLocal(await studio.setPostNoteResolved(n.id, userId, wasResolved)); }, origin, undefined, async () => { postNotes.upsertLocal(await studio.setPostNoteResolved(n.id, userId, !wasResolved)); });
    }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not update the note', 'error'); }
  };
  const remove = async (n: PostNote) => {
    // A resolved note cannot be inserted again (the policy refuses it), so only an open one offers Undo.
    const canUndo = !n.resolved_at;
    if (!await confirm(canUndo ? 'Delete this note? Ctrl/⌘ Z brings it back.' : 'Delete this note? It is resolved, so this cannot be undone.')) return;
    postNotes.removeLocal(n.id);
    try {
      if (canUndo) await undoableDelete({ label: 'Deleted a note', sources: [{ table: 'post_notes', column: 'id', value: n.id }], remove: () => studio.deletePostNote(n.id), after: () => postNotes.upsertLocal(n), redoAfter: () => postNotes.removeLocal(n.id) });
      else await studio.deletePostNote(n.id);
    }
    catch (e) { postNotes.upsertLocal(n); toast(e instanceof Error ? e.message : 'Could not delete the note', 'error'); }
  };

  return (
    <div className={s.panel}>
      <div className={s.toolbar} style={{ marginBottom: 10 }}>
        <div className={s.panelTitle} style={{ marginBottom: 0 }}>Notes · {open} open</div>
        <div className={s.actions}>
          <Select size="sm" aria-label="Filter by department" value={dept} onChange={(e) => setDept(e.target.value as PostDepartment | '')}>
            <option value="">All departments</option>
            {POST_DEPARTMENTS.map((d) => <option key={d} value={d}>{DEPT_LABEL[d]}</option>)}
          </Select>
          <FilterBar label="Show notes" groups={[{ name: 'Show', value: show, onChange: setShow, options: [
            { value: 'open', label: 'Open', count: open },
            { value: 'all', label: 'All', count: notes.length },
          ] }]} />
        </div>
      </div>
      {list.length === 0 ? (
        <div className={s.hint}>{notes.length === 0 ? 'No notes on this cut yet.' : 'Nothing here — every note in this view is resolved.'}</div>
      ) : (
        <div className={s.stack} style={{ gap: 4 }}>
          {list.map((n) => {
            const sc = n.scene_id ? sceneById.get(n.scene_id) : undefined;
            return (
              <div key={n.id} className={cx(s.noteRow, n.resolved_at && s.noteDone)}>
                <PlainButton type="button" className={s.noteTime} onClick={() => player.current?.seek(Number(n.at_seconds))} title="Jump to this moment">{formatTimecode(Number(n.at_seconds))}</PlainButton>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className={s.noteMeta}>
                    <span className={cx(s.tag, s[`dept_${n.department}`])}>{DEPT_LABEL[n.department as PostDepartment] ?? n.department}</span>
                    {sc && <span className={s.hint}>Sc {sc.scene_number} · {sc.heading ?? sc.title}</span>}
                    {sc?.script_id && (
                      <PlainButton type="button" className={s.noteScript} onClick={() => openInScript(sc, n.id)}
                        aria-label={`In script: open ${n.line_text ? 'the line' : `scene ${sc.scene_number}`}`}>
                        <FileText size={12} aria-hidden /> In script
                      </PlainButton>
                    )}
                  </div>
                  {n.line_text && <q className={s.noteLine}>{n.line_text}</q>}
                  <div className={s.noteBody}>{n.body}</div>
                </div>
                <IconButton size="sm" onClick={() => void toggle(n)} label={n.resolved_at ? 'Reopen note' : 'Resolve note'} title={n.resolved_at ? 'Reopen' : 'Resolve'}>
                  {n.resolved_at ? <CheckCircle2 size={16} color="var(--ok)" aria-hidden /> : <Circle size={16} aria-hidden />}
                </IconButton>
                {(n.created_by === userId || isOwner) && (
                  <IconButton size="sm" tone="danger" onClick={() => void remove(n)} label="Delete note"><Trash2 size={12} aria-hidden /></IconButton>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Pipeline & deliverables ──────────────────────────────────────────────────

function PipelineView({ onNavigate }: { onNavigate?: (place: Place) => boolean }) {
  const { project } = useStudio();
  const items = usePostItems(project.id);
  const people = useProjectPeople(project.id, project.creator_id);

  if (items.status === 'error') return <ErrorBar message={items.error ?? 'Could not load the pipeline'} onRetry={() => void items.reload()} />;
  return (
    <div className={s.stack} style={{ gap: 18 }}>
      <FinishingPath items={items} people={people} onNavigate={onNavigate} />
      <div>
        <h3 className={s.panelTitle} style={{ margin: '0 0 4px' }}>Your own items</h3>
        <p className={s.hint} style={{ margin: '0 0 10px' }}>Anything the path does not cover. These are ticked by hand: nothing in the suite checks them.</p>
        <div className={s.postCols}>
          <ItemList kind="stage" title="Stages" items={items} people={people} />
          <ItemList kind="deliverable" title="Deliverables" items={items} people={people} />
        </div>
      </div>
    </div>
  );
}

function ItemList({ kind, title, items, people }: { kind: 'stage' | 'deliverable'; title: string; items: ReturnType<typeof usePostItems>; people: Array<{ id: string; username: string }> }) {
  const { project } = useStudio();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [draft, setDraft] = useState('');
  // Steps of the finishing path have their own rows above; this list is the items typed by hand.
  const list = items.rows.filter((i) => i.kind === kind && !i.step_key);
  const done = list.filter((i) => i.status === 'done').length;
  const today = new Date().toISOString().slice(0, 10);

  const save = async (item: PostItem, patch: Partial<Pick<PostItem, 'status' | 'due_date' | 'assigned_to'>>) => {
    items.upsertLocal({ ...item, ...patch });
    try { items.upsertLocal(await studio.updatePostItem(item.id, patch)); }
    catch (e) { items.upsertLocal(item); toast(e instanceof Error ? e.message : 'Could not save', 'error'); }
  };
  const add = async () => {
    const t = draft.trim();
    if (!t) return;
    try {
      const [row] = await studio.addPostItems(project.id, [{ kind, title: t, position: items.rows.reduce((m, i) => Math.max(m, i.position), -1) + 1 }]);
      items.upsertLocal(row); setDraft('');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not add', 'error'); }
  };
  const remove = async (item: PostItem) => {
    if (!await confirm(`Remove “${item.title}”? Ctrl/⌘ Z brings it back.`)) return;
    items.removeLocal(item.id);
    try { await undoableDelete({ label: `Removed “${item.title}”`, sources: [{ table: 'post_items', column: 'id', value: item.id }], remove: () => studio.deletePostItem(item.id), after: () => items.upsertLocal(item), redoAfter: () => items.removeLocal(item.id) }); }
    catch (e) { items.upsertLocal(item); toast(e instanceof Error ? e.message : 'Could not remove', 'error'); }
  };

  return (
    <div className={s.panel}>
      <div className={s.panelTitle}><ListChecks size={14} /> {title} · {done}/{list.length} done</div>
      <ProgressBar value={done} max={list.length} label={`${title} progress`} tone="ok" size="sm" decorative />
      <div className={s.stack} style={{ gap: 4, marginTop: 10 }}>
        {list.map((item) => (
          <div key={item.id} className={cx(s.itemRow, item.status === 'done' && s.noteDone)}>
            <SteppedDisc compact label={`Status of ${item.title}`} value={item.status}
              options={POST_STATUSES.map((st) => ({ value: st, label: STATUS_LABEL[st] }))}
              onChange={(st) => void save(item, { status: st })} />
            <span className={s.itemTitle}>{item.title}</span>
            <div className={s.itemMeta}>
            <Input
              type="date" size="sm" style={{ width: 140 }} aria-label={`Due date for ${item.title}`} value={item.due_date ?? ''}
              className={item.status !== 'done' && item.due_date && item.due_date < today ? s.overdue : undefined}
              onChange={(e) => void save(item, { due_date: e.target.value || null })}
            />
            <Select size="sm" aria-label={`Owner of ${item.title}`} value={item.assigned_to ?? ''} onChange={(e) => void save(item, { assigned_to: e.target.value || null })}>
              <option value="">No owner</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.username}</option>)}
            </Select>
            </div>
            <IconButton size="sm" tone="danger" onClick={() => void remove(item)} label={`Remove ${item.title}`}><Trash2 size={12} aria-hidden /></IconButton>
          </div>
        ))}
      </div>
      <div className={s.row} style={{ marginTop: 10 }}>
        <label className={s.srOnly} htmlFor={`add-${kind}`}>Add to {title.toLowerCase()}</label>
        <Input id={`add-${kind}`} size="sm" style={{ flex: 1 }} placeholder={kind === 'stage' ? 'Add a stage…' : 'Add a deliverable…'} value={draft} maxLength={200}
          onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void add(); }} />
        <Button aria-label="Add" type="button" variant="quiet" size="sm" onClick={() => void add()} disabled={!draft.trim()}><Plus size={12} /></Button>
      </div>
    </div>
  );
}
