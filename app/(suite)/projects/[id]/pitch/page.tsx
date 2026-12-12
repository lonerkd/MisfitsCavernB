'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { FadeClamp } from '@/components/ui/fades';
import { ExternalLink, Copy, Plus, Trash2, GripVertical, Image as ImageIcon, Film, DollarSign, Users, FileText, Type, Video, Globe } from 'lucide-react';
import { getProjectRow } from '@/lib/supabase/project-hub';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { getProjectCrew } from '@/lib/supabase/crew-management';
import { logActivity } from '@/lib/supabase/activity';
import { awaitOSUser } from '@/lib/os';
import { textOn } from '@/lib/util/color';
import { hasLiveLink, visibilityOf, type PortfolioVisibility } from '@/lib/portfolio/visibility';
import {
  createPortfolioProject,
  setPortfolioVisibility,
  findPitchBoard,
  getPitchMaterial,
  getPortfolioBlocks,
  addPortfolioBlock,
  updatePortfolioBlock,
  deletePortfolioBlock,
  reorderPortfolioBlocks,
  type PortfolioBlock,
  type PortfolioBlockType,
} from '@/lib/supabase/portfolio';

type LibPayload = Omit<Partial<PortfolioBlock>, 'block_type'> & { block_type: PortfolioBlockType };

type LibTab = 'concept' | 'scene' | 'budget' | 'crew' | 'script' | 'custom';

const TAB_META: { id: LibTab; label: string; icon: React.ReactNode }[] = [
  { id: 'concept', label: 'Concept', icon: <ImageIcon size={13} /> },
  { id: 'scene', label: 'Scenes', icon: <Film size={13} /> },
  { id: 'budget', label: 'Budget', icon: <DollarSign size={13} /> },
  { id: 'crew', label: 'Crew', icon: <Users size={13} /> },
  { id: 'script', label: 'Script', icon: <FileText size={13} /> },
  { id: 'custom', label: 'Custom', icon: <Type size={13} /> },
];

const BLOCK_ICON: Record<PortfolioBlockType, React.ReactNode> = {
  cover: <Type size={13} />,
  concept: <ImageIcon size={13} />,
  scene: <Film size={13} />,
  budget: <DollarSign size={13} />,
  crew: <Users size={13} />,
  script: <FileText size={13} />,
  text: <Type size={13} />,
  media: <Video size={13} />,
};

export default function PitchBoardPage() {
  const params = useParams();
  const projectId = String(params.id);
  const { toast } = useToast();
  const confirm = useConfirm();

  const [userId, setUserId] = useState<string | null>(null);
  const [project, setProject] = useState<{ title: string; description: string | null; accent_color: string | null; project_type: string | null } | null>(null);
  const [portfolioId, setPortfolioId] = useState<string | null>(null);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [boardVisibility, setBoardVisibility] = useState<PortfolioVisibility>('private');
  const [blocks, setBlocks] = useState<PortfolioBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [fatal, setFatal] = useState<string | null>(null);

  const [tab, setTab] = useState<LibTab>('concept');
  const [concepts, setConcepts] = useState<{ id: string; title: string | null; image_url: string }[]>([]);
  const [unpublishedUploads, setUnpublishedUploads] = useState(0);
  const [scenes, setScenes] = useState<{ id: string; scene_number: number | null; title: string | null; location: string | null; time_of_day: string | null }[]>([]);
  const [budget, setBudget] = useState<{ category: string; amount: number }[]>([]);
  const [crew, setCrew] = useState<{ user_id: string; username?: string; role: string; avatar_url?: string }[]>([]);
  const [scriptScenes, setScriptScenes] = useState<{ heading: string; excerpt: string }[]>([]);

  const [customTitle, setCustomTitle] = useState('');
  const [customBody, setCustomBody] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');

  const accent = project?.accent_color || '#8b5cf6';

  const libDragRef = useRef<LibPayload | null>(null);
  const [blockDragIdx, setBlockDragIdx] = useState<number | null>(null);
  const [dropIdx, setDropIdx] = useState<number | null>(null);
  const [canvasHot, setCanvasHot] = useState(false);

  // ── bootstrap ──────────────────────────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const user = await awaitOSUser();
        if (!alive) return;
        if (!user) { setFatal('Sign in to build a pitch board.'); setLoading(false); return; }
        setUserId(user.id);

        const proj = await getProjectRow(projectId);
        if (!alive) return;
        if (!proj) { setFatal('Project not found.'); setLoading(false); return; }
        setProject({ title: proj.title, description: proj.description, accent_color: proj.accent_color, project_type: proj.project_type });

        const existing = await findPitchBoard(projectId, user.id);

        let pid: string; let token: string;
        if (existing) {
          pid = existing.id; token = existing.share_token ?? ''; setBoardVisibility(visibilityOf(existing.visibility));
        } else {
          const created = await createPortfolioProject({
            user_id: user.id,
            title: proj.title,
            category: proj.project_type,
            source_project_id: projectId,
          });
          pid = created.id; token = created.share_token ?? '';
          logActivity(`published a pitch board for "${proj.title}"`, 'portfolio', pid);
        }
        if (!alive) return;
        setPortfolioId(pid); setShareToken(token);

        const existingBlocks = await getPortfolioBlocks(pid);
        if (!alive) return;

        if (existingBlocks.length === 0) {

          const cover = await addPortfolioBlock({
            portfolio_project_id: pid,
            block_type: 'cover',
            position: 0,
            title: proj.title,
            body: proj.description || null,
          });
          setBlocks([cover]);
        } else {
          setBlocks(existingBlocks);
        }

        const [material, cr] = await Promise.all([getPitchMaterial(projectId), getProjectCrew(projectId)]);
        if (!alive) return;
        // A public pitch board needs URLs that keep working: linked images as-is,
        // uploads through the /m/<id> permalink — which serves only published ones.
        setConcepts(material.images.flatMap((m) => {
          const url = m.storage_path ? (m.shared ? `${window.location.origin}/m/${m.id}` : null) : m.external_url;
          return url ? [{ id: m.id, title: m.title || null, image_url: url }] : [];
        }));
        setUnpublishedUploads(material.images.filter((m) => m.storage_path && !m.shared).length);
        setScenes(material.scenes as any);
        setBudget(material.budget);
        setCrew((cr || []).map((m: any) => ({ user_id: m.user_id, username: m.username, role: m.role, avatar_url: m.avatar_url })));
        const content = material.scriptContent;
        if (content && content.trim()) {
          try {
            // The ScriptOS parser is the heaviest thing this page used to
            // ship up front, and it only feeds the Script tab's scene
            // excerpts — load it on demand, once there is a script to read,
            // so the board's first paint does not carry it.
            const { parseScript } = await import('@/lib/scriptos/parser');
            if (!alive) return;
            const parsed = parseScript(content);
            const lines = parsed.lines || [];
            setScriptScenes((parsed.scenes || []).map((sc: any) => ({
              heading: sc.heading,
              excerpt: lines.slice(sc.startIndex, sc.endIndex + 1).map((l: any) => l.text).join('\n').trim().slice(0, 1200),
            })));
          } catch {  }
        }
      } catch (e: any) {
        if (alive) setFatal(e.message || 'Failed to load the pitch board.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [projectId]);

  // ── block ops ────────────────────────────────────────────────────────────────
  const addBlock = useCallback(async (payload: LibPayload) => {
    if (!portfolioId) return;
    try {
      const created = await addPortfolioBlock({
        ...payload,
        portfolio_project_id: portfolioId,
        position: blocks.length,
      });
      setBlocks(prev => [...prev, created]);
    } catch (e: any) {
      toast(e.message || 'Could not add that block', 'error');
    }
  }, [portfolioId, blocks.length, toast]);

  const removeBlock = useCallback(async (id: string) => {
    if (!await confirm('Remove this block from the board? Ctrl/⌘ Z brings it back.')) return;
    const prev = blocks;
    const gone = blocks.find(b => b.id === id);
    setBlocks(p => p.filter(b => b.id !== id));
    try {
      // Loaded on the first remove: the board page sits at its bundle budget.
      const { undoableDelete } = await import('@/lib/os/undo-rows');
      await undoableDelete({ label: 'Removed a pitch board block', sources: [{ table: 'portfolio_blocks', column: 'id', value: id }],
        remove: () => deletePortfolioBlock(id),
        after: () => { if (gone) setBlocks(p => p.some(b => b.id === id) ? p : [...p, gone].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))); } });
    } catch (e: any) {
      toast(e.message || 'Could not remove block', 'error');
      setBlocks(prev);
    }
  }, [blocks, confirm, toast]);

  const saveBlockText = useCallback(async (id: string, patch: { title?: string; body?: string }) => {
    setBlocks(p => p.map(b => b.id === id ? { ...b, ...patch } : b));
    try {
      await updatePortfolioBlock(id, patch);
    } catch (e: any) {
      toast(e.message || 'Could not save edit', 'error');
    }
  }, [toast]);

  const commitReorder = useCallback(async (from: number, to: number) => {
    if (from === to) return;
    const next = [...blocks];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setBlocks(next);
    try {
      await reorderPortfolioBlocks(next.map(b => b.id));
    } catch (e: any) {
      toast(e.message || 'Could not save new order', 'error');
    }
  }, [blocks, toast]);

  // ── library → payload builders ───────────────────────────────────────────────
  const addConcept = (c: { id: string; title: string | null; image_url: string }) =>
    ({ block_type: 'concept' as const, title: c.title || 'Concept', image_url: c.image_url, source_ref_id: c.id });
  const addScene = (s: typeof scenes[number]) =>
    ({ block_type: 'scene' as const, title: `${s.scene_number ? s.scene_number + '. ' : ''}${s.title || s.location || 'Scene'}`, meta: { location: s.location, time_of_day: s.time_of_day, scene_number: s.scene_number }, source_ref_id: s.id });
  const addBudgetBlock = () => {
    const total = budget.reduce((sum, l) => sum + l.amount, 0);
    return { block_type: 'budget' as const, title: 'Budget', meta: { total, lines: budget } };
  };
  const addCrew = (m: typeof crew[number]) =>
    ({ block_type: 'crew' as const, title: m.username || 'Crew', body: m.role, image_url: m.avatar_url || null, source_ref_id: m.user_id });
  const addScriptScene = (s: { heading: string; excerpt: string }) =>
    ({ block_type: 'script' as const, title: s.heading, body: s.excerpt });

  // ── drag handlers ────────────────────────────────────────────────────────────
  const onLibDragStart = (payload: LibPayload) => { libDragRef.current = payload; };
  const onLibDragEnd = () => { libDragRef.current = null; setCanvasHot(false); };

  const onCanvasDrop = () => {
    const p = libDragRef.current;
    setCanvasHot(false);
    if (p) { addBlock(p); libDragRef.current = null; }
  };

  if (loading) {
    return <Shell><Centered>ASSEMBLING BOARD…</Centered></Shell>;
  }
  if (fatal) {
    return <Shell><Centered>{fatal}</Centered></Shell>;
  }

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)' }}>
      <h1 className="sr-only">Pitch board</h1>
      <header style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12, padding: '12px 24px 0' }}>
        <h1 className="sr-only">Pitch board</h1>
        {shareToken && !hasLiveLink(boardVisibility) && portfolioId && (
          <button
            onClick={() => {
              setPortfolioVisibility(portfolioId, 'unlisted')
                .then(() => { setBoardVisibility('unlisted'); toast('Anyone with the link can now see this board', 'success'); })
                .catch((e: unknown) => toast(e instanceof Error ? e.message : 'Could not publish the link', 'error'));
            }}
            style={btnStyle(accent, true)}
          >
            Publish a link
          </button>
        )}
        {shareToken && hasLiveLink(boardVisibility) && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => {
                navigator.clipboard.writeText(`${window.location.origin}/p/${shareToken}`)
                  .then(() => toast('Share link copied', 'success'))
                  .catch(() => toast('Couldn’t copy — use Preview and copy the address.', 'error'));
              }}
              style={btnStyle(accent, false)}
            >
              <Copy size={12} /> Copy link
            </button>
            <Link href={`/p/${shareToken}`} target="_blank" style={{ ...btnStyle(accent, true), textDecoration: 'none' }}>
              <ExternalLink size={12} /> Preview
            </Link>
          </div>
        )}
      </header>

      {/* Portfolio pieces and their blocks are public by design (anyone, signed
          in or not, can read them) — say so where blocks are added. */}
      <div role="note" style={{
        display: 'flex', alignItems: 'center', gap: 8, padding: '8px 24px',
        background: 'rgba(var(--accent-rgb), 0.08)', borderBottom: '1px solid rgba(var(--accent-rgb), 0.18)',
        fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)',
      }}>
        <Globe size={12} aria-hidden style={{ color: 'var(--accent)', flexShrink: 0 }} />
        This is public: anyone can see what you put on this board, including budget and crew blocks.
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 340px) 1fr', gap: 0, alignItems: 'stretch', minHeight: 'calc(100dvh - 60px)' }}>
        <aside style={{ borderRight: '1px solid rgba(var(--ink-rgb), 0.05)', padding: 16, overflowY: 'auto' }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', marginBottom: 12 }}>ASSET LIBRARY</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 16 }}>
            {TAB_META.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} style={{
                display: 'flex', alignItems: 'center', gap: 5, padding: '6px 9px', borderRadius: 8, cursor: 'pointer',
                fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', whiteSpace: 'nowrap',
                background: tab === t.id ? accent : 'rgba(var(--ink-rgb), 0.04)',
                color: tab === t.id ? textOn(accent) : 'var(--fg-muted)',
                border: `1px solid ${tab === t.id ? accent : 'rgba(var(--ink-rgb), 0.06)'}`,
              }}>
                {t.icon}{t.label}
              </button>
            ))}
          </div>

          {tab === 'concept' && (
            <LibList empty={concepts.length === 0 ? (unpublishedUploads ? `${unpublishedUploads} upload${unpublishedUploads === 1 ? '' : 's'} in the Studio library — include them in the share link (Studio → Share) to use them here` : 'No images in the Studio library yet') : undefined}>
              {concepts.map(c => (
                <LibraryCard key={c.id} accent={accent} onAdd={() => addBlock(addConcept(c))} onDragStart={() => onLibDragStart(addConcept(c))} onDragEnd={onLibDragEnd}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- any host */}
                  {c.image_url && <img src={c.image_url} alt="" width={26} height={26} referrerPolicy="no-referrer" style={{ borderRadius: 4, objectFit: 'cover', flexShrink: 0 }} />}
                  <span style={cardLabel}>{c.title || 'Untitled concept'}</span>
                </LibraryCard>
              ))}
            </LibList>
          )}

          {tab === 'scene' && (
            <LibList empty={scenes.length === 0 ? 'No scenes scheduled in Studio yet' : undefined}>
              {scenes.map(s => (
                <LibraryCard key={s.id} accent={accent} onAdd={() => addBlock(addScene(s))} onDragStart={() => onLibDragStart(addScene(s))} onDragEnd={onLibDragEnd}>
                  <Film size={13} style={{ flexShrink: 0, opacity: 0.6 }} />
                  <span style={cardLabel}>{s.scene_number ? `${s.scene_number}. ` : ''}{s.title || s.location || 'Scene'}{s.time_of_day ? ` — ${s.time_of_day}` : ''}</span>
                </LibraryCard>
              ))}
            </LibList>
          )}

          {tab === 'budget' && (
            <LibList empty={budget.length === 0 ? 'No budget line items yet' : undefined}>
              {budget.length > 0 && (
                <LibraryCard accent={accent} onAdd={() => addBlock(addBudgetBlock())} onDragStart={() => onLibDragStart(addBudgetBlock())} onDragEnd={onLibDragEnd}>
                  <DollarSign size={13} style={{ flexShrink: 0, opacity: 0.6 }} />
                  <span style={cardLabel}>Budget summary — ${budget.reduce((s, l) => s + l.amount, 0).toLocaleString()} · {budget.length} line{budget.length === 1 ? '' : 's'}</span>
                </LibraryCard>
              )}
            </LibList>
          )}

          {tab === 'crew' && (
            <LibList empty={crew.length === 0 ? 'No crew on this project yet' : undefined}>
              {crew.map(m => (
                <LibraryCard key={m.user_id} accent={accent} onAdd={() => addBlock(addCrew(m))} onDragStart={() => onLibDragStart(addCrew(m))} onDragEnd={onLibDragEnd}>
                  <Users size={13} style={{ flexShrink: 0, opacity: 0.6 }} />
                  <span style={cardLabel}>{m.username || 'Crew'} · {m.role}</span>
                </LibraryCard>
              ))}
            </LibList>
          )}

          {tab === 'script' && (
            <LibList empty={scriptScenes.length === 0 ? 'No script content to excerpt yet' : undefined}>
              {scriptScenes.map((s, i) => (
                <LibraryCard key={i} accent={accent} onAdd={() => addBlock(addScriptScene(s))} onDragStart={() => onLibDragStart(addScriptScene(s))} onDragEnd={onLibDragEnd}>
                  <FileText size={13} style={{ flexShrink: 0, opacity: 0.6 }} />
                  <span style={cardLabel}>{s.heading}</span>
                </LibraryCard>
              ))}
            </LibList>
          )}

          {tab === 'custom' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', marginBottom: 6 }}>TEXT BLOCK</div>
                <input value={customTitle} onChange={e => setCustomTitle(e.target.value)} placeholder="Heading (optional)" style={inputStyle} />
                <textarea value={customBody} onChange={e => setCustomBody(e.target.value)} placeholder="Write anything — a logline, a director's note, a pitch…" style={{ ...inputStyle, minHeight: 70, marginTop: 6, resize: 'vertical' }} />
                <button
                  disabled={!customTitle.trim() && !customBody.trim()}
                  onClick={() => { addBlock({ block_type: 'text', title: customTitle || null, body: customBody || null }); setCustomTitle(''); setCustomBody(''); }}
                  style={{ ...addAllStyle(accent), marginTop: 8, opacity: (!customTitle.trim() && !customBody.trim()) ? 0.4 : 1 }}
                >
                  <Plus size={12} /> Add text block
                </button>
              </div>
              <div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', marginBottom: 6 }}>MEDIA (YOUTUBE / IMAGE URL)</div>
                <input value={mediaUrl} onChange={e => setMediaUrl(e.target.value)} placeholder="https://youtube.com/… or image URL" style={inputStyle} />
                <button
                  disabled={!mediaUrl.trim()}
                  onClick={() => {
                    const url = mediaUrl.trim();
                    const isYt = /youtube\.com|youtu\.be/.test(url);
                    addBlock({ block_type: 'media', image_url: null, meta: { media_type: isYt ? 'youtube' : 'image', url } });
                    setMediaUrl('');
                  }}
                  style={{ ...addAllStyle(accent), marginTop: 8, opacity: mediaUrl.trim() ? 1 : 0.4 }}
                >
                  <Plus size={12} /> Add media block
                </button>
              </div>
            </div>
          )}
        </aside>

        <div
          onDragOver={e => { if (libDragRef.current) { e.preventDefault(); setCanvasHot(true); } }}
          onDragLeave={() => setCanvasHot(false)}
          onDrop={e => { e.preventDefault(); onCanvasDrop(); }}
          style={{
            padding: 24, overflowY: 'auto',
            background: canvasHot ? `${accent}0d` : 'transparent',
            transition: 'background 0.2s',
          }}
        >
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', marginBottom: 16 }}>
            THE DECK · {blocks.length} BLOCK{blocks.length === 1 ? '' : 'S'} · drag to reorder, drag from the library to add
          </div>

          {blocks.length === 0 ? (
            <div style={{ border: `1px dashed ${accent}55`, borderRadius: 14, padding: '48px 24px', textAlign: 'center', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>
              Drag assets from the library, or click one, to start building your pitch.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 'var(--w-reading)' }}>
              {blocks.map((b, i) => (
                <BlockCard
                  key={b.id}
                  block={b}
                  accent={accent}
                  isDragging={blockDragIdx === i}
                  isDropTarget={dropIdx === i && blockDragIdx !== null && blockDragIdx !== i}
                  onDragStart={() => setBlockDragIdx(i)}
                  onDragOver={() => { if (blockDragIdx !== null && dropIdx !== i) setDropIdx(i); }}
                  onDragEnd={() => { setBlockDragIdx(null); setDropIdx(null); }}
                  onDrop={() => { if (blockDragIdx !== null && blockDragIdx !== i) commitReorder(blockDragIdx, i); setBlockDragIdx(null); setDropIdx(null); }}
                  onRemove={() => removeBlock(b.id)}
                  onSaveText={(patch) => saveBlockText(b.id, patch)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Board block card ───────────────────────────────────────────────────────────
function BlockCard({ block, accent, isDragging, isDropTarget, onDragStart, onDragOver, onDragEnd, onDrop, onRemove, onSaveText }: {
  block: PortfolioBlock;
  accent: string;
  isDragging: boolean;
  isDropTarget: boolean;
  onDragStart: () => void;
  onDragOver: () => void;
  onDragEnd: () => void;
  onDrop: () => void;
  onRemove: () => void;
  onSaveText: (patch: { title?: string; body?: string }) => void;
}) {
  const editable = block.block_type === 'cover' || block.block_type === 'text';
  const [editing, setEditing] = useState(false);
  const [t, setT] = useState(block.title || '');
  const [bd, setBd] = useState(block.body || '');

  return (
    <div
      draggable
      onDragStart={e => { onDragStart(); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; }}
      onDragOver={e => { e.preventDefault(); onDragOver(); }}
      onDragEnd={onDragEnd}
      onDrop={e => { e.preventDefault(); onDrop(); }}
      style={{
        display: 'flex', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: 14,
        background: 'var(--glass)',
        border: `1px solid ${isDropTarget ? accent : 'rgba(var(--ink-rgb), 0.07)'}`,
        borderLeft: `3px solid ${accent}`,
        opacity: isDragging ? 0.4 : 1,
        transition: 'border-color 0.15s, opacity 0.15s',
      }}
    >
      <div style={{ cursor: 'grab', color: 'var(--fg-dim)', paddingTop: 2, flexShrink: 0 }} title="Drag to reorder"><GripVertical size={15} /></div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <span style={{ color: accent, display: 'flex' }}>{BLOCK_ICON[block.block_type]}</span>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', textTransform: 'var(--caps)' }}>{block.block_type}</span>
        </div>

        {editing ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input value={t} onChange={e => setT(e.target.value)} placeholder="Heading" style={inputStyle} />
            <textarea value={bd} onChange={e => setBd(e.target.value)} placeholder="Body" style={{ ...inputStyle, minHeight: 60, resize: 'vertical' }} />
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => { onSaveText({ title: t, body: bd }); setEditing(false); }} style={addAllStyle(accent)}>Save</button>
              <button onClick={() => { setT(block.title || ''); setBd(block.body || ''); setEditing(false); }} style={{ ...btnStyle(accent, false), padding: '6px 10px' }}>Cancel</button>
            </div>
          </div>
        ) : (
          <BlockPreview block={block} />
        )}
      </div>

      <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
        {editable && !editing && (
          <button onClick={() => setEditing(true)} aria-label="edit" style={iconBtn}>✎</button>
        )}
        <button onClick={onRemove} aria-label="remove" style={iconBtn}><Trash2 size={13} /></button>
      </div>
    </div>
  );
}

function BlockPreview({ block }: { block: PortfolioBlock }) {
  switch (block.block_type) {
    case 'concept':
    case 'media':
      return (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- any host */}
          {block.image_url && <img src={block.image_url} alt="" width={56} height={40} referrerPolicy="no-referrer" style={{ borderRadius: 8, objectFit: 'cover' }} />}
          <div style={{ minWidth: 0 }}>
            {block.title && <div style={previewTitle}>{block.title}</div>}
            {block.meta?.url && <div style={{ ...previewBody, wordBreak: 'break-all' }}>{block.meta.url}</div>}
          </div>
        </div>
      );
    case 'budget': {
      const total = block.meta?.total ?? 0;
      const lines = block.meta?.lines || [];
      return (
        <div>
          <div style={previewTitle}>Budget — ${Number(total).toLocaleString()}</div>
          <div style={previewBody}>{lines.length} line item{lines.length === 1 ? '' : 's'}</div>
        </div>
      );
    }
    case 'crew':
      return (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- any host */}
          {block.image_url && <img src={block.image_url} alt="" width={32} height={32} referrerPolicy="no-referrer" style={{ borderRadius: '50%', objectFit: 'cover' }} />}
          <div>
            <div style={previewTitle}>{block.title}</div>
            {block.body && <div style={previewBody}>{block.body}</div>}
          </div>
        </div>
      );
    case 'script':
      return (
        <div>
          <div style={previewTitle}>{block.title}</div>
          {block.body && <FadeClamp style={{ ...previewBody, whiteSpace: 'pre-wrap', maxHeight: 66, overflow: 'hidden' }}>{block.body}</FadeClamp>}
        </div>
      );
    case 'scene':
      return (
        <div>
          <div style={previewTitle}>{block.title}</div>
          {(block.meta?.location || block.meta?.time_of_day) && (
            <div style={previewBody}>{[block.meta?.location, block.meta?.time_of_day].filter(Boolean).join(' · ')}</div>
          )}
        </div>
      );
    default:
      return (
        <div>
          {block.title && <div style={previewTitle}>{block.title}</div>}
          {block.body && <div style={previewBody}>{block.body}</div>}
          {!block.title && !block.body && <div style={{ ...previewBody, opacity: 0.5 }}>Empty — click ✎ to edit</div>}
        </div>
      );
  }
}

// ── small pieces / styles ─────────────────────────────────────────────────────
function Shell({ children }: { children: React.ReactNode }) {
  return <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)' }}>{children}</div>;
}
function Centered({ children }: { children: React.ReactNode }) {
  return <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)' }}>{children}</div>;
}
function LibList({ children, empty }: { children?: React.ReactNode; empty?: string }) {
  if (empty) return <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', padding: '8px 0' }}>{empty}</div>;
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{children}</div>;
}
function LibraryCard({ children, accent, onAdd, onDragStart, onDragEnd }: { children: React.ReactNode; accent: string; onAdd: () => void; onDragStart: () => void; onDragEnd: () => void }) {
  return (
    <div
      draggable
      onDragStart={e => { onDragStart(); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy'; }}
      onDragEnd={onDragEnd}
      onClick={onAdd}
      title="Drag onto the board, or click to add"
      style={{
        display: 'flex', alignItems: 'center', gap: 8, padding: '7px 9px', borderRadius: 8, cursor: 'grab',
        background: 'rgba(var(--ink-rgb), 0.03)', border: '1px solid var(--hairline)',
        transition: 'border-color 0.15s, background 0.15s',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = `${accent}66`; e.currentTarget.style.background = `${accent}0f`; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(var(--ink-rgb), 0.06)'; e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.03)'; }}
    >
      {children}
      <Plus size={13} style={{ marginLeft: 'auto', flexShrink: 0, color: accent }} />
    </div>
  );
}

const cardLabel: React.CSSProperties = { fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 };
const previewTitle: React.CSSProperties = { fontFamily: 'var(--sans, var(--serif))', fontSize: 13, color: 'var(--fg)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const previewBody: React.CSSProperties = { fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)', marginTop: 3 };
const inputStyle: React.CSSProperties = { width: '100%', padding: '7px 9px', background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid var(--line)', color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11, boxSizing: 'border-box', outline: 'none', borderRadius: 8 };
const iconBtn: React.CSSProperties = { background: 'none', border: 'none', color: 'var(--fg-dim)', cursor: 'pointer', fontSize: 13, lineHeight: 1, display: 'flex', alignItems: 'center', padding: 3, opacity: 0.8, minWidth: 24, minHeight: 24, justifyContent: 'center' };

function btnStyle(accent: string, filled: boolean): React.CSSProperties {
  return {
    display: 'flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 8, cursor: 'pointer',
    fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)',
    background: filled ? accent : 'rgba(var(--ink-rgb), 0.05)',
    color: filled ? textOn(accent) : 'var(--fg)',
    border: `1px solid ${filled ? accent : 'rgba(var(--ink-rgb), 0.1)'}`,
  };
}
function addAllStyle(accent: string): React.CSSProperties {
  return { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%', padding: '8px 10px', borderRadius: 8, cursor: 'pointer', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', background: `${accent}22`, color: accent, border: `1px solid ${accent}55` };
}
