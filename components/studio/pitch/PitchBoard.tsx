'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Copy, DollarSign, ExternalLink, FileText, Film, Globe, GripVertical, Image as ImageIcon, Pencil, Plus, Trash2, Type, Users, Video } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { PanelLoading } from '@/components/ui/Loading';
import { FadeClamp } from '@/components/ui/fades';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { useProjectCrew } from '../production/useProjectCrew';
import { ErrorBar } from '../ui';
import { logActivity } from '@/lib/supabase/activity';
import { hasLiveLink, visibilityOf, type PortfolioVisibility } from '@/lib/portfolio/visibility';
import {
  addPortfolioBlock,
  createPortfolioProject,
  deletePortfolioBlock,
  findPitchBoard,
  getPitchMaterial,
  getPortfolioBlocks,
  reorderPortfolioBlocks,
  setPortfolioVisibility,
  updatePortfolioBlock,
  type PitchMaterial,
  type PortfolioBlock,
  type PortfolioBlockType,
} from '@/lib/supabase/portfolio';
import { useStudio } from '../StudioContext';
import s from './pitchBoard.module.css';

/**
 * The pitch board editor, inside Library › Pitch (backlog 3.66 d). It used to
 * be a page of its own at /projects/[id]/pitch, which now redirects here. A
 * board is a portfolio piece owned by whoever builds it; it starts private and
 * its blocks are public once a link is published, so nothing is created until
 * the person asks for it (the old page made one on every visit).
 */

/** What a block's meta holds, by kind (the column is untyped JSON). */
interface BlockMeta {
  url?: string;
  media_type?: 'youtube' | 'image';
  total?: number;
  lines?: { category: string; amount: number }[];
  location?: string | null;
  time_of_day?: string | null;
  scene_number?: number | null;
}
const metaOf = (b: PortfolioBlock): BlockMeta => (b.meta && typeof b.meta === 'object' ? (b.meta as BlockMeta) : {});

type NewBlock = Omit<Partial<PortfolioBlock>, 'block_type'> & { block_type: PortfolioBlockType };
type Kind = 'concept' | 'scene' | 'budget' | 'crew' | 'script' | 'custom';
type Concept = { id: string; title: string | null; image_url: string };
type Scene = PitchMaterial['scenes'][number];
type CrewRow = { user_id: string; username: string | null; role: string; avatar_url: string | null };
type ScriptScene = { heading: string; excerpt: string };

const KINDS: { id: Kind; label: string }[] = [
  { id: 'concept', label: 'Images' },
  { id: 'scene', label: 'Scenes' },
  { id: 'budget', label: 'Budget' },
  { id: 'crew', label: 'Crew' },
  { id: 'script', label: 'Script excerpts' },
  { id: 'custom', label: 'Your own text or link' },
];

const BLOCK_ICON: Record<PortfolioBlockType, React.ReactNode> = {
  cover: <Type size={12} aria-hidden />,
  concept: <ImageIcon size={12} aria-hidden />,
  scene: <Film size={12} aria-hidden />,
  budget: <DollarSign size={12} aria-hidden />,
  crew: <Users size={12} aria-hidden />,
  script: <FileText size={12} aria-hidden />,
  text: <Type size={12} aria-hidden />,
  media: <Video size={12} aria-hidden />,
};

const message = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);

export function PitchBoard() {
  const { project, userId } = useStudio();
  const projectId = project.id;
  const { toast } = useToast();
  const confirm = useConfirm();

  const [state, setState] = useState<'loading' | 'none' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0); // Try again on a failed read loads the board again
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [boardId, setBoardId] = useState<string | null>(null);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<PortfolioVisibility>('private');
  const [blocks, setBlocks] = useState<PortfolioBlock[]>([]);

  const [kind, setKind] = useState<Kind>('concept');
  const [concepts, setConcepts] = useState<Concept[]>([]);
  const [unpublishedUploads, setUnpublishedUploads] = useState(0);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [budget, setBudget] = useState<{ category: string; amount: number }[]>([]);
  // Read apart from the rest of the material, so a failed read neither empties the board's pickers nor looks like no crew.
  const team = useProjectCrew(state === 'ready' ? projectId : null);
  const crew: CrewRow[] = team.rows.map((m) => ({ user_id: m.user_id, username: m.username ?? null, role: m.role, avatar_url: m.avatar_url ?? null }));
  const [scriptScenes, setScriptScenes] = useState<ScriptScene[]>([]);

  const [customTitle, setCustomTitle] = useState('');
  const [customBody, setCustomBody] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');

  const [libDrag, setLibDrag] = useState<NewBlock | null>(null);
  const [blockDragIdx, setBlockDragIdx] = useState<number | null>(null);
  const [dropIdx, setDropIdx] = useState<number | null>(null);
  const [deckHot, setDeckHot] = useState(false);

  // The board, if this person has one for this project.
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    (async () => {
      try {
        if (attempt) setState('loading');
        const existing = await findPitchBoard(projectId, userId);
        if (!alive) return;
        if (!existing) { setState('none'); return; }
        setBoardId(existing.id);
        setShareToken(existing.share_token);
        setVisibility(visibilityOf(existing.visibility));
        let rows = await getPortfolioBlocks(existing.id);
        if (!alive) return;
        // A board with no blocks gets its title page back, as the old pitch page did.
        if (rows.length === 0) {
          rows = [await addPortfolioBlock({ portfolio_project_id: existing.id, block_type: 'cover', position: 0, title: project.title, body: project.description || null })];
          if (!alive) return;
        }
        setBlocks(rows);
        setState('ready');
      } catch (e) {
        if (alive) { setError(message(e, 'Could not load the pitch board. Try again.')); setState('error'); }
      }
    })();
    return () => { alive = false; };
    // The project's title and description only seed a missing cover; a rename should not reload the board.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, userId, attempt]);

  // The material the board is built from, once there is a board to build.
  useEffect(() => {
    if (state !== 'ready') return;
    let alive = true;
    (async () => {
      try {
        const material = await getPitchMaterial(projectId);
        if (!alive) return;
        // A published board needs addresses that keep working: linked images
        // as they are, uploads through /m/<id>, which serves only shared ones.
        setConcepts(material.images.flatMap((m) => {
          const url = m.storage_path ? (m.shared ? `${window.location.origin}/m/${m.id}` : null) : m.external_url;
          return url ? [{ id: m.id, title: m.title || null, image_url: url }] : [];
        }));
        setUnpublishedUploads(material.images.filter((m) => m.storage_path && !m.shared).length);
        setScenes(material.scenes);
        setBudget(material.budget);
        const content = material.scriptContent;
        if (content && content.trim()) {
          // The parser is heavy and only feeds the Script list: load it when
          // there is a script to read.
          const { parseScript } = await import('@/lib/scriptos/parser');
          if (!alive) return;
          const [{ loadReadingContext }, { readingFormat }] = await Promise.all([import('@/lib/studio/reading-context'), import('@/lib/scriptos/reading-format')]);
          const context = material.scriptId ? await loadReadingContext(material.scriptId) : undefined;
          if (!alive) return;
          const parsed = parseScript(content, readingFormat(material.scriptFormat), undefined, context ? { context } : undefined);
          const lines = parsed.lines || [];
          setScriptScenes((parsed.scenes || []).map((sc) => ({
            heading: sc.heading,
            excerpt: lines.slice(sc.startIndex, sc.endIndex + 1).map((l) => l.text).join('\n').trim().slice(0, 1200),
          })));
        }
      } catch (e) {
        if (alive) toast(message(e, 'Could not load the project’s material. Try again.'), 'error');
      }
    })();
    return () => { alive = false; };
  }, [state, projectId, toast]);

  const start = async () => {
    if (!userId || starting) return;
    setStarting(true);
    try {
      const created = await createPortfolioProject({
        user_id: userId,
        title: project.title,
        category: project.project_type ?? null,
        source_project_id: projectId,
      }) as { id: string; share_token: string | null; visibility: string };
      const cover = await addPortfolioBlock({
        portfolio_project_id: created.id,
        block_type: 'cover',
        position: 0,
        title: project.title,
        body: project.description || null,
      });
      logActivity(`started a pitch board for "${project.title}"`, 'portfolio', created.id);
      setBoardId(created.id);
      setShareToken(created.share_token);
      setVisibility(visibilityOf(created.visibility));
      setBlocks([cover]);
      setState('ready');
    } catch (e) {
      toast(message(e, 'Could not start the pitch board. Try again.'), 'error');
    } finally {
      setStarting(false);
    }
  };

  const addBlock = useCallback(async (payload: NewBlock) => {
    if (!boardId) return;
    try {
      const position = blocks.reduce((max, b) => Math.max(max, (b.position ?? 0) + 1), 0);
      const created = await addPortfolioBlock({ ...payload, portfolio_project_id: boardId, position });
      setBlocks((prev) => [...prev, created]);
    } catch (e) {
      toast(message(e, 'Could not add that block. Try again.'), 'error');
    }
  }, [boardId, blocks, toast]);

  const removeBlock = useCallback(async (id: string) => {
    if (!await confirm('Remove this block from the board? Ctrl/⌘ Z brings it back.')) return;
    const before = blocks;
    const gone = blocks.find((b) => b.id === id);
    setBlocks((p) => p.filter((b) => b.id !== id));
    try {
      const { undoableDelete } = await import('@/lib/os/undo-rows');
      await undoableDelete({
        label: 'Removed a pitch board block',
        sources: [{ table: 'portfolio_blocks', column: 'id', value: id }],
        remove: () => deletePortfolioBlock(id),
        after: () => { if (gone) setBlocks((p) => p.some((b) => b.id === id) ? p : [...p, gone].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))); },
        redoAfter: () => setBlocks((p) => p.filter((b) => b.id !== id)),
      });
    } catch (e) {
      toast(message(e, 'Could not remove the block. Try again.'), 'error');
      setBlocks(before);
    }
  }, [blocks, confirm, toast]);

  const saveBlockText = useCallback(async (id: string, patch: { title?: string; body?: string }) => {
    const before = blocks;
    setBlocks((p) => p.map((b) => b.id === id ? { ...b, ...patch } : b));
    try {
      await updatePortfolioBlock(id, patch);
    } catch (e) {
      setBlocks(before);
      toast(message(e, 'Could not save the edit. Try again.'), 'error');
    }
  }, [blocks, toast]);

  const moveBlock = useCallback(async (from: number, to: number) => {
    if (from === to || to < 0 || to >= blocks.length) return;
    const before = blocks;
    const next = [...blocks];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    // Keep each block's position in step with the order on screen, so an undo puts a block back where it was seen.
    const renumbered = next.map((b, i) => ({ ...b, position: i }));
    setBlocks(renumbered);
    try {
      await reorderPortfolioBlocks(renumbered.map((b) => b.id));
    } catch (e) {
      setBlocks(before);
      toast(message(e, 'Could not save the new order. Try again.'), 'error');
    }
  }, [blocks, toast]);

  const publish = () => {
    if (!boardId) return;
    setPortfolioVisibility(boardId, 'unlisted')
      .then(() => { setVisibility('unlisted'); toast('Anyone with the link can now see this board', 'success'); })
      .catch((e: unknown) => toast(message(e, 'Could not publish the link. Try again.'), 'error'));
  };
  const copyLink = () => {
    if (!shareToken) return;
    navigator.clipboard.writeText(`${window.location.origin}/p/${shareToken}`)
      .then(() => toast('Share link copied', 'success'))
      .catch(() => toast('Couldn’t copy. Open Preview and copy the address.', 'error'));
  };

  // Material → a new block.
  const fromConcept = (c: Concept): NewBlock => ({ block_type: 'concept', title: c.title || 'Concept', image_url: c.image_url, source_ref_id: c.id });
  const fromScene = (sc: Scene): NewBlock => ({
    block_type: 'scene',
    title: `${sc.scene_number ? `${sc.scene_number}. ` : ''}${sc.title || sc.location || 'Scene'}`,
    meta: { location: sc.location, time_of_day: sc.time_of_day, scene_number: sc.scene_number },
    source_ref_id: sc.id,
  });
  const budgetTotal = budget.reduce((sum, l) => sum + l.amount, 0);
  const fromBudget = (): NewBlock => ({ block_type: 'budget', title: 'Budget', meta: { total: budgetTotal, lines: budget } });
  const fromCrew = (m: CrewRow): NewBlock => ({ block_type: 'crew', title: m.username || 'Crew', body: m.role, image_url: m.avatar_url, source_ref_id: m.user_id });
  const fromScript = (sc: ScriptScene): NewBlock => ({ block_type: 'script', title: sc.heading, body: sc.excerpt });

  const piece = (key: string, block: NewBlock, icon: React.ReactNode, label: string) => (
    <Button
      key={key}
      variant="ghost"
      size="sm"
      className={s.item}
      draggable
      onDragStart={(e) => { setLibDrag(block); e.dataTransfer.effectAllowed = 'copy'; }}
      onDragEnd={() => { setLibDrag(null); setDeckHot(false); }}
      onClick={() => void addBlock(block)}
      title="Add to the deck, or drag it there"
    >
      {icon}
      <span className={s.itemLabel}>{label}</span>
      <Plus size={12} aria-hidden className={s.itemPlus} />
    </Button>
  );

  if (state === 'loading') return <PanelLoading label="Loading the pitch board" minHeight={160} />;
  if (state === 'error') return <div className={`${s.board} ${s.start}`} role="alert"><p>{error}</p><Button type="button" variant="quiet" size="sm" onClick={() => setAttempt((n) => n + 1)}>Try again</Button></div>;
  if (state === 'none') {
    return (
      <div className={`${s.board} ${s.start}`}>
        <h3 className={s.title}>Pitch board</h3>
        <p>A pitch board lays out pages from this project: images, scenes, the budget, crew and script excerpts. It stays private until you publish a link to it.</p>
        <Button size="sm" leftIcon={<Plus size={14} aria-hidden />} isLoading={starting} onClick={() => void start()}>
          Start the pitch board
        </Button>
      </div>
    );
  }

  const live = hasLiveLink(visibility);

  return (
    <section className={s.board} aria-labelledby="pitch-board-title">
      <div className={s.head}>
        <h3 id="pitch-board-title" className={s.title}>Pitch board</h3>
        <div className={s.actions}>
          {shareToken && !live && <Button size="sm" onClick={publish}>Publish a link</Button>}
          {shareToken && live && (
            <>
              <Button variant="quiet" size="sm" leftIcon={<Copy size={12} aria-hidden />} onClick={copyLink}>Copy link</Button>
              <Button variant="quiet" size="sm" href={`/p/${shareToken}`} external leftIcon={<ExternalLink size={12} aria-hidden />}>Preview</Button>
            </>
          )}
        </div>
      </div>

      {/* Blocks are readable by anyone once a link is published: say so where they are added. */}
      <div role="note" className={s.public}>
        <Globe size={12} aria-hidden />
        {live
          ? 'This board is published: anyone with the link sees what you put on it, budget and crew blocks included.'
          : 'Once you publish a link, anyone with it sees what you put on this board, budget and crew blocks included.'}
      </div>

      <div className={s.grid}>
        <div className={s.material}>
          <Select size="sm" className={s.kinds} aria-label="Material to add" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
            {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
          </Select>

          {kind === 'concept' && (
            <div className={s.list}>
              {concepts.length === 0 && (
                <p className={s.empty}>
                  {unpublishedUploads
                    ? `${unpublishedUploads} upload${unpublishedUploads === 1 ? '' : 's'} in the library aren’t shared yet. Include them in the share link to use them here.`
                    : 'No images in the library yet.'}
                </p>
              )}
              {concepts.map((c) => piece(c.id, fromConcept(c),
                // eslint-disable-next-line @next/next/no-img-element -- any host
                <img src={c.image_url} alt="" width={26} height={26} referrerPolicy="no-referrer" className={s.thumb} />,
                c.title || 'Untitled image'))}
            </div>
          )}

          {kind === 'scene' && (
            <div className={s.list}>
              {scenes.length === 0 && <p className={s.empty}>No scenes in the Studio yet.</p>}
              {scenes.map((sc) => piece(sc.id, fromScene(sc), <Film size={12} aria-hidden />,
                `${sc.scene_number ? `${sc.scene_number}. ` : ''}${sc.title || sc.location || 'Scene'}${sc.time_of_day ? `, ${sc.time_of_day}` : ''}`))}
            </div>
          )}

          {kind === 'budget' && (
            <div className={s.list}>
              {budget.length === 0
                ? <p className={s.empty}>No budget lines yet.</p>
                : piece('budget', fromBudget(), <DollarSign size={12} aria-hidden />,
                  `Budget summary: $${budgetTotal.toLocaleString()} over ${budget.length} line${budget.length === 1 ? '' : 's'}`)}
            </div>
          )}

          {kind === 'crew' && (
            <div className={s.list}>
              {team.failed && <ErrorBar message="Could not read the project’s crew." onRetry={team.reload} />}
              {!team.failed && !team.known && <p className={s.empty}>Loading the crew…</p>}
              {team.known && crew.length === 0 && <p className={s.empty}>No crew on this project yet.</p>}
              {crew.map((m) => piece(m.user_id, fromCrew(m), <Users size={12} aria-hidden />, `${m.username || 'Crew'} · ${m.role}`))}
            </div>
          )}

          {kind === 'script' && (
            <div className={s.list}>
              {scriptScenes.length === 0 && <p className={s.empty}>No script to take excerpts from yet.</p>}
              {scriptScenes.map((sc, i) => piece(`${i}-${sc.heading}`, fromScript(sc), <FileText size={12} aria-hidden />, sc.heading))}
            </div>
          )}

          {kind === 'custom' && (
            <>
              <form
                className={s.form}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!customTitle.trim() && !customBody.trim()) return;
                  void addBlock({ block_type: 'text', title: customTitle.trim() || null, body: customBody.trim() || null });
                  setCustomTitle(''); setCustomBody('');
                }}
              >
                <p className={s.label}>Text block</p>
                <Input size="sm" aria-label="Text block heading" value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} placeholder="Heading (optional)" />
                <Textarea aria-label="Text block body" value={customBody} onChange={(e) => setCustomBody(e.target.value)} placeholder="A logline, a director’s note, the pitch…" rows={3} />
                <Button type="submit" variant="quiet" size="sm" leftIcon={<Plus size={12} aria-hidden />} disabled={!customTitle.trim() && !customBody.trim()}>Add text block</Button>
              </form>
              <form
                className={s.form}
                onSubmit={(e) => {
                  e.preventDefault();
                  const url = mediaUrl.trim();
                  if (!/^https?:\/\//i.test(url)) { toast('Paste a link that starts with https://', 'error'); return; }
                  const youtube = /youtube\.com|youtu\.be/i.test(url);
                  void addBlock({ block_type: 'media', image_url: null, meta: { media_type: youtube ? 'youtube' : 'image', url } });
                  setMediaUrl('');
                }}
              >
                <p className={s.label}>Video or image link</p>
                <Input size="sm" type="url" aria-label="Video or image link" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="https://youtube.com/… or an image link" />
                <Button type="submit" variant="quiet" size="sm" leftIcon={<Plus size={12} aria-hidden />} disabled={!mediaUrl.trim()}>Add media block</Button>
              </form>
            </>
          )}
        </div>

        <div
          className={`${s.deck} ${deckHot ? s.deckHot : ''}`}
          onDragOver={(e) => { if (libDrag) { e.preventDefault(); setDeckHot(true); } }}
          onDragLeave={() => setDeckHot(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDeckHot(false);
            setLibDrag(null);
            if (libDrag) void addBlock(libDrag);
          }}
        >
          <p className={s.label}>The deck · {blocks.length} block{blocks.length === 1 ? '' : 's'}</p>
          {blocks.length === 0 ? (
            <div className={s.deckEmpty}>Pick material on the left, or drag it here, to start the pitch.</div>
          ) : (
            <ol className={s.blocks} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {blocks.map((b, i) => (
                <BlockCard
                  key={b.id}
                  block={b}
                  first={i === 0}
                  last={i === blocks.length - 1}
                  dragging={blockDragIdx === i}
                  target={dropIdx === i && blockDragIdx !== null && blockDragIdx !== i}
                  onDragStart={() => setBlockDragIdx(i)}
                  onDragOver={() => { if (blockDragIdx !== null && dropIdx !== i) setDropIdx(i); }}
                  onDragEnd={() => { setBlockDragIdx(null); setDropIdx(null); }}
                  onDrop={() => { if (blockDragIdx !== null && blockDragIdx !== i) void moveBlock(blockDragIdx, i); setBlockDragIdx(null); setDropIdx(null); }}
                  onMove={(by) => void moveBlock(i, i + by)}
                  onRemove={() => void removeBlock(b.id)}
                  onSaveText={(patch) => void saveBlockText(b.id, patch)}
                />
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}

function BlockCard({ block, first, last, dragging, target, onDragStart, onDragOver, onDragEnd, onDrop, onMove, onRemove, onSaveText }: {
  block: PortfolioBlock;
  first: boolean;
  last: boolean;
  dragging: boolean;
  target: boolean;
  onDragStart: () => void;
  onDragOver: () => void;
  onDragEnd: () => void;
  onDrop: () => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  onSaveText: (patch: { title?: string; body?: string }) => void;
}) {
  const editable = block.block_type === 'cover' || block.block_type === 'text';
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(block.title || '');
  const [body, setBody] = useState(block.body || '');
  const name = block.title || block.block_type;

  return (
    <li
      draggable={!editing}
      onDragStart={(e) => { onDragStart(); e.dataTransfer.effectAllowed = 'move'; }}
      onDragOver={(e) => { e.preventDefault(); onDragOver(); }}
      onDragEnd={onDragEnd}
      onDrop={(e) => { e.preventDefault(); onDrop(); }}
      className={`${s.block} ${target ? s.blockTarget : ''} ${dragging ? s.blockDragging : ''}`}
    >
      <span className={s.grip} title="Drag to reorder" aria-hidden><GripVertical size={16} /></span>

      <div className={s.blockBody}>
        <div className={s.kind}>{BLOCK_ICON[block.block_type]}{block.block_type}</div>
        {editing ? (
          <form
            className={s.form}
            onSubmit={(e) => { e.preventDefault(); onSaveText({ title, body }); setEditing(false); }}
          >
            <Input size="sm" aria-label="Heading" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Heading" />
            <Textarea aria-label="Body" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Body" rows={3} />
            <div style={{ display: 'flex', gap: 6 }}>
              <Button type="submit" size="sm">Save</Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => { setTitle(block.title || ''); setBody(block.body || ''); setEditing(false); }}>Cancel</Button>
            </div>
          </form>
        ) : (
          <BlockPreview block={block} />
        )}
      </div>

      <div className={s.blockTools}>
        <Button variant="icon" size="sm" aria-label={`Move ${name} up`} disabled={first} onClick={() => onMove(-1)}>↑</Button>
        <Button variant="icon" size="sm" aria-label={`Move ${name} down`} disabled={last} onClick={() => onMove(1)}>↓</Button>
        {editable && !editing && (
          <Button variant="icon" size="sm" aria-label={`Edit ${name}`} onClick={() => setEditing(true)}><Pencil size={12} aria-hidden /></Button>
        )}
        <Button variant="icon" size="sm" aria-label={`Remove ${name}`} onClick={onRemove}><Trash2 size={12} aria-hidden /></Button>
      </div>
    </li>
  );
}

function BlockPreview({ block }: { block: PortfolioBlock }) {
  const meta = metaOf(block);
  switch (block.block_type) {
    case 'concept':
    case 'media':
      return (
        <div className={s.previewMedia}>
          {/* eslint-disable-next-line @next/next/no-img-element -- any host */}
          {block.image_url && <img src={block.image_url} alt="" width={56} height={40} referrerPolicy="no-referrer" className={s.previewImg} />}
          <div style={{ minWidth: 0 }}>
            {block.title && <div className={s.previewTitle}>{block.title}</div>}
            {meta.url && <div className={s.previewBody} style={{ wordBreak: 'break-all' }}>{meta.url}</div>}
          </div>
        </div>
      );
    case 'budget': {
      const lines = meta.lines || [];
      return (
        <div>
          <div className={s.previewTitle}>Budget: ${Number(meta.total ?? 0).toLocaleString()}</div>
          <div className={s.previewBody}>{lines.length} line{lines.length === 1 ? '' : 's'}</div>
        </div>
      );
    }
    case 'crew':
      return (
        <div className={s.previewMedia}>
          {/* eslint-disable-next-line @next/next/no-img-element -- any host */}
          {block.image_url && <img src={block.image_url} alt="" width={32} height={32} referrerPolicy="no-referrer" className={s.avatar} />}
          <div>
            <div className={s.previewTitle}>{block.title}</div>
            {block.body && <div className={s.previewBody}>{block.body}</div>}
          </div>
        </div>
      );
    case 'script':
      return (
        <div>
          <div className={s.previewTitle}>{block.title}</div>
          {block.body && <FadeClamp className={s.previewBody} style={{ whiteSpace: 'pre-wrap', maxHeight: 66, overflow: 'hidden' }}>{block.body}</FadeClamp>}
        </div>
      );
    case 'scene':
      return (
        <div>
          <div className={s.previewTitle}>{block.title}</div>
          {(meta.location || meta.time_of_day) && <div className={s.previewBody}>{[meta.location, meta.time_of_day].filter(Boolean).join(' · ')}</div>}
        </div>
      );
    default:
      return (
        <div>
          {block.title && <div className={s.previewTitle}>{block.title}</div>}
          {block.body && <div className={s.previewBody}>{block.body}</div>}
          {!block.title && !block.body && <div className={s.previewBody}>Empty. Edit it to add words.</div>}
        </div>
      );
  }
}
