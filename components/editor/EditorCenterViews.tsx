'use client';

import { SCRIPT_TEXT_HINTS } from './textHints';
import { moveTarget, focusMoved } from '@/lib/util/reorderKeys';
import React, { useState } from 'react';
import { StructurePicker } from '@/components/story/StructurePicker';
import { getStructure, checkCoverage } from '@/lib/story/structures';
import { templateSkeleton, type SkeletonScene } from '@/lib/story/interview';
import type { StoryChoice } from '@/lib/story/useStoryChoice';
import { useToast } from '@/components/ui/Toast';
import { motion } from 'framer-motion';
import type { ScriptLine } from '@/lib/scriptos/types';
import { formatRuntime } from '@/lib/scriptos/timing';
import { TYPE_COLORS } from './editorConstants';
import { CARD_COLORS } from '@/lib/scriptos/sceneVisuals';
import { usePillZone } from '@/lib/os/PillContext';
import { usePresence } from '@/lib/os/PresenceContext';

// Entrance stagger, capped: the motion vocabulary's helper (lib/ui/motion).
// Uncapped, scene 184's card faded in after 7.4 s and read as missing.
import { staggerDelay } from '@/lib/ui/motion';
export { staggerDelay };

/**
 * Each scene's [start, end) line range, aligned with scenesList, in one
 * pass. The board and outline used to findIndex/indexOf/slice per scene —
 * O(scenes × lines) on every render, which janks past a few hundred scenes.
 */
export function sceneLineRanges(lines: ScriptLine[], scenesList: ScriptLine[]): Array<{ start: number; end: number }> {
  const indexById = new Map<string, number>();
  lines.forEach((l, i) => { if (!indexById.has(l.id)) indexById.set(l.id, i); });
  return scenesList.map((scene, i) => {
    const start = indexById.get(scene.id) ?? lines.length;
    const next = i + 1 < scenesList.length ? indexById.get(scenesList[i + 1].id) : undefined;
    return { start, end: next != null && next > start ? next : lines.length };
  });
}

// ── BOARD: drag-and-drop scene cards ────────────────────────────────────────
export function BoardView({
  scenesList, lines, sceneColors, sceneNotes, sceneWordCounts, sceneRuntimes,
  dragSceneIdx, setDragSceneIdx, dropSceneIdx, setDropSceneIdx,
  jumpToScene, setSceneNote, reorderScenes,
}: {
  scenesList: ScriptLine[];
  lines: ScriptLine[];
  /** Per scene, by index in scenesList. */
  sceneColors: Array<string | null>;
  sceneNotes: string[];
  sceneWordCounts: number[];
  /** Per scene, by index in scenesList: the timing module's runtime in seconds — the one time estimate, as everywhere else. */
  sceneRuntimes: number[];
  dragSceneIdx: number | null;
  setDragSceneIdx: (i: number | null) => void;
  dropSceneIdx: number | null;
  setDropSceneIdx: (i: number | null) => void;
  jumpToScene: (sceneIndex: number) => void;
  setSceneNote: (sceneIndex: number, note: string) => void;
  reorderScenes: (from: number, to: number) => void;
}) {
  // Cast and preview per scene, computed once for the whole board instead of
  // each card searching the script for its own scene.
  const cardData = React.useMemo(() => {
    const ranges = sceneLineRanges(lines, scenesList);
    return ranges.map(({ start, end }) => {
      const body = lines.slice(start + 1, end);
      return {
        cast: [...new Set(body.filter(l => l.type === 'character').map(l => l.text.trim()))],
        preview: lines.slice(start + 1, start + 5).filter(l => l.type === 'action').map(l => l.text).join(' '),
      };
    });
  }, [lines, scenesList]);
  if (scenesList.length === 0) {
    return (
      <div style={{ flex: 1, overflowY: 'auto', padding: '40px', display: 'flex', flexWrap: 'wrap', gap: 20, alignContent: 'flex-start' }}>
        <div style={{ width: '100%', textAlign: 'center', color: 'var(--fg-dim)', marginTop: 100, fontStyle: 'italic' }}>No scenes to display on board.</div>
      </div>
    );
  }
  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '40px', display: 'flex', flexWrap: 'wrap', gap: 20, alignContent: 'flex-start' }}>
      {scenesList.map((scene, i) => (
        <SceneBoardCard
          key={i} scene={scene} index={i} cast={cardData[i]?.cast ?? []} preview={cardData[i]?.preview ?? ''}
          cardColor={sceneColors[i] || CARD_COLORS[i % CARD_COLORS.length]}
          wordCount={sceneWordCounts[i] || 0}
          runtime={sceneRuntimes[i] ?? 0}
          note={sceneNotes[i] || ''}
          isDragging={dragSceneIdx === i}
          isDropTarget={dropSceneIdx === i && dragSceneIdx !== null && dragSceneIdx !== i}
          onJump={() => jumpToScene(i)}
          onMove={(to) => { reorderScenes(i, to); focusMoved('board', to); }}
          count={scenesList.length}
          onSetNote={note => setSceneNote(i, note)}
          onDragStart={(e) => { setDragSceneIdx(i); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; }}
          onDragOver={(e) => { e.preventDefault(); if (dropSceneIdx !== i) setDropSceneIdx(i); }}
          onDragEnd={() => { setDragSceneIdx(null); setDropSceneIdx(null); }}
          onDrop={(e) => { e.preventDefault(); if (dragSceneIdx !== null && dragSceneIdx !== i) reorderScenes(dragSceneIdx, i); setDragSceneIdx(null); setDropSceneIdx(null); }}
        />
      ))}
    </div>
  );
}

function SceneBoardCard({
  scene, index, cast: sceneCast, preview, cardColor, wordCount, runtime, note, isDragging, isDropTarget,
  onJump, onMove, count, onSetNote, onDragStart, onDragOver, onDragEnd, onDrop,
}: {
  scene: ScriptLine;
  index: number;
  cast: string[];
  preview: string;
  cardColor: string;
  wordCount: number;
  /** The timing module's runtime for this scene, in seconds. */
  runtime: number;
  note: string;
  isDragging: boolean;
  isDropTarget: boolean;
  onJump: () => void;
  onMove: (to: number) => void;
  count: number;
  onSetNote: (note: string) => void;
  onDragStart: (e: any) => void;
  onDragOver: (e: any) => void;
  onDragEnd: () => void;
  onDrop: (e: any) => void;
}) {
  const zoneHandlers = usePillZone({
    module: 'editor',
    title: scene.text,
    accent: cardColor,
    fields: [
      { label: 'Cast', value: sceneCast.length ? sceneCast.join(', ') : '—' },
      { label: 'Words', value: `${wordCount}`, color: cardColor },
    ],
    actions: [
      { id: 'jump-scene', slot: 'open', label: '→ Jump to Scene', onClick: onJump },
    ],
  }, 2);

  const { onlineUsers } = usePresence();
  const activeUsers = React.useMemo(() => onlineUsers.filter(u => u.sceneIdx === index), [onlineUsers, index]);

  return (
    <div
      onClick={() => { onJump(); zoneHandlers.onClick(); }}
      role="group" tabIndex={0} data-reorder="board" data-index={index}
      aria-label={`Scene ${index + 1}: ${scene.text}. Enter opens it in the script. Alt and the arrow keys move it.`}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter') { e.preventDefault(); onJump(); return; }
        const to = moveTarget(e.key, e.altKey, index, count);
        if (to !== null) { e.preventDefault(); onMove(to); }
      }}
      onMouseEnter={zoneHandlers.onMouseEnter}
      onMouseLeave={zoneHandlers.onMouseLeave}
      onPointerDown={zoneHandlers.onPointerDown}
      onPointerMove={zoneHandlers.onPointerMove}
      onPointerUp={zoneHandlers.onPointerUp}
      onPointerCancel={zoneHandlers.onPointerCancel}
      onPointerLeave={zoneHandlers.onPointerLeave}
      onContextMenu={zoneHandlers.onContextMenu}
      style={{ cursor: 'grab' }}
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: staggerDelay(index, 0.04) }}
        whileHover={{ y: -4, boxShadow: `0 20px 48px rgba(var(--scrim-rgb), 0.5), 0 0 0 1px ${cardColor}25` }}

      title="Drag, or Alt + arrow keys, to reorder · click to open in the script"
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDrop={onDrop}
      style={{
        width: 272, minHeight: 180,
        background: 'var(--bg-3)',
        border: `1px solid ${isDropTarget ? cardColor : 'rgba(var(--ink-rgb), 0.06)'}`,
        borderTop: `2px solid ${cardColor}`,
        borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column',
        opacity: isDragging ? 0.4 : 1,
        transition: 'box-shadow 0.35s, border-color 0.2s, opacity 0.2s', cursor: 'grab',
      }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, alignItems: 'center' }}>
        <span style={{ fontSize: 11, color: 'var(--fg-muted)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>Scene {index + 1}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {activeUsers.length > 0 && (
            <div style={{ display: 'flex', marginRight: 4 }}>
              {activeUsers.slice(0, 3).map((u, ui) => (
                <div key={u.userId} title={`${u.email} is here`} style={{
                  width: 16, height: 16, borderRadius: '50%', background: u.color, color: 'var(--on-accent)',
                  border: '2px solid var(--bg-3)', marginLeft: ui > 0 ? -6 : 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 11, fontWeight: 700, zIndex: 3 - ui,
                }}>
                  {u.email[0].toUpperCase()}
                </div>
              ))}
            </div>
          )}
          <span style={{ fontSize: 11, color: cardColor, fontFamily: 'var(--mono)' }}>{wordCount}w · {formatRuntime(runtime)}</span>
        </div>
      </div>
      <div style={{ fontSize: 13, fontWeight: 700, color: cardColor, marginBottom: 10, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{scene.text}</div>
      <textarea
        defaultValue={note}
        onClick={e => e.stopPropagation()}
        onBlur={e => onSetNote(e.target.value)}
        placeholder="Beat / summary — what has to happen here?"
        {...SCRIPT_TEXT_HINTS}
        style={{ width: '100%', minHeight: 44, resize: 'none', background: 'var(--sunken)', border: '1px solid var(--hairline)', borderRadius: 8, padding: '6px 8px', color: 'var(--fg)', fontSize: 16, lineHeight: 1.4, fontFamily: 'inherit', outline: 'none', marginBottom: 8 }}
      />
      <div style={{ flex: 1, fontSize: 11, color: 'var(--fg-dim)', overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
        {preview}
      </div>
      </motion.div>
    </div>
  );
}

// ── OUTLINE: filterable scene list with tag colors ──────────────────────────
export function OutlineView({
  sceneFilter, setSceneFilter, filteredScenes, scenesList, lines,
  sceneColors, sceneNotes, jumpToScene, tagScene, onStoryInterview, story, onApplyStructure,
}: {
  sceneFilter: 'all' | 'int' | 'ext' | 'day' | 'night';
  setSceneFilter: (f: 'all' | 'int' | 'ext' | 'day' | 'night') => void;
  filteredScenes: ScriptLine[];
  scenesList: ScriptLine[];
  lines: ScriptLine[];
  sceneColors: Array<string | null>;
  sceneNotes: string[];
  jumpToScene: (sceneIndex: number) => void;
  tagScene: (sceneIndex: number, color: string) => void;
  onStoryInterview?: () => void;
  /** The project's one structure choice, shared with the story interview. */
  story: StoryChoice;
  onApplyStructure: (scenes: SkeletonScene[]) => void;
}) {
  const { toast } = useToast();
  // A script outside a project has nowhere to keep a choice: it is a preview on this screen.
  const [preview, setPreview] = useState('none');
  // Until the project's choice is read, nothing is shown or applied in its place.
  const unread = !!story.projectId && !story.loaded;
  const structureId = story.projectId ? story.shown ?? 'none' : preview;
  const pickStructure = (id: string) => {
    if (!story.projectId) { setPreview(id); return; }
    story.choose(id).catch((e) => toast(`Structure not saved: ${e instanceof Error ? e.message : 'unknown error'}. Only the project owner can change it.`, 'error'));
  };
  // The colour palette is closed until a scene's tag is pressed: six dots on every row were noise, and each is a 44 pt target on a phone.
  const [paletteFor, setPaletteFor] = useState<number | null>(null);
  const structure = getStructure(structureId) ?? getStructure('none')!;
  // Per-scene row data in one pass (ranges precomputed), keyed by scene id so
  // a filtered list needs no indexOf/findIndex per row.
  const rowBySceneId = React.useMemo(() => {
    const ranges = sceneLineRanges(lines, scenesList);
    const m = new Map<string, { globalIdx: number; chars: string[]; wc: number; preview: string }>();
    scenesList.forEach((scene, globalIdx) => {
      const { start, end } = ranges[globalIdx];
      const sceneLines = lines.slice(start, end);
      m.set(scene.id, {
        globalIdx,
        chars: [...new Set(sceneLines.filter(l => l.type === 'character').map(l => l.text.trim()))],
        wc: sceneLines.reduce((sum, l) => sum + l.text.split(/\s+/).filter(Boolean).length, 0),
        preview: sceneLines.filter(l => l.type === 'action').slice(0, 2).map(l => l.text).join(' '),
      });
    });
    return m;
  }, [lines, scenesList]);
  const positions = scenesList.length > 1 ? scenesList.map((_, i) => i / (scenesList.length - 1)) : scenesList.map(() => 0);
  const coverage = checkCoverage(structure, positions);
  const coveredCount = coverage.filter((c) => c.covered).length;
  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: 'clamp(16px, 4vw, 40px)', maxWidth: 900, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16, alignItems: 'center' }}>
        {unread
          ? (story.error
            ? <><span role="alert" style={{ fontSize: 11, color: 'var(--fg-muted)' }}>Could not load the story structure.</span><button type="button" onClick={story.retry} style={{ padding: '6px 12px', borderRadius: 20, fontSize: 11, fontWeight: 600, border: 'none', background: 'rgba(var(--ink-rgb), 0.08)', color: 'var(--fg-strong)', cursor: 'pointer' }}>Retry</button></>
            : <span style={{ fontSize: 11, color: 'var(--fg-muted)' }}>Loading the story structure…</span>)
          : <StructurePicker value={structureId} onChange={pickStructure} form={story.form} />}
        {structure.id !== 'none' && (
          <span style={{ fontSize: 11, color: 'var(--fg-muted)' }}>
            {coveredCount}/{coverage.length} beats covered
          </span>
        )}
        {structure.id !== 'none' && (
          <button type="button" onClick={() => onApplyStructure(templateSkeleton(structure.beats))} title="Add a scene for each beat that is not in the script yet" style={{ padding: '6px 12px', borderRadius: 20, fontSize: 11, fontWeight: 600, border: 'none', background: 'rgba(var(--ink-rgb), 0.08)', color: 'var(--fg-strong)', cursor: 'pointer' }}>Add beats as scenes</button>
        )}
        {(story.projectId ? story.unsaved : structure.id !== 'none') && (
          <span style={{ fontSize: 11, color: 'var(--fg-muted)' }}>Preview only, not saved</span>
        )}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 24 }}>
        {(['all', 'int', 'ext', 'day', 'night'] as const).map(f => (
          <button key={f} onClick={() => setSceneFilter(f)} style={{ padding: '6px 14px', borderRadius: 20, fontSize: 11, fontWeight: 600, border: 'none', background: sceneFilter === f ? 'rgba(var(--ink-rgb), 0.12)' : 'rgba(var(--ink-rgb), 0.03)', color: sceneFilter === f ? 'var(--fg-strong)' : 'var(--fg-muted)', cursor: 'pointer', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>{f}</button>
        ))}
        <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--fg-muted)', alignSelf: 'center' }}>{filteredScenes.length} scene{filteredScenes.length !== 1 ? 's' : ''}</span>
        {onStoryInterview && (
          <button onClick={onStoryInterview} style={{ padding: '6px 12px', borderRadius: 20, fontSize: 11, fontWeight: 600, border: 'none', background: 'rgba(var(--ink-rgb), 0.08)', color: 'var(--fg-strong)', cursor: 'pointer' }}>Interview</button>
        )}
      </div>
      {filteredScenes.length === 0 ? (
        <div style={{ textAlign: 'center', color: 'var(--fg-dim)', marginTop: 80, fontStyle: 'italic' }}>No scenes match the filter.</div>
      ) : (
        filteredScenes.map((scene, i) => {
          const row = rowBySceneId.get(scene.id);
          const globalIdx = row?.globalIdx ?? i;
          const sceneChars = row?.chars ?? [];
          const wc = row?.wc ?? 0;
          const actionPreview = row?.preview ?? '';
          return (
            <motion.div key={scene.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: staggerDelay(i, 0.03) }} style={{ display: 'flex', gap: 16, padding: '16px 0', borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)' }}>
              {(() => { const tag = sceneColors[globalIdx]; return (
                <div style={{ width: 40, textAlign: 'right', fontSize: 12, fontWeight: 700, color: tag || 'var(--fg-muted)', fontFamily: 'var(--mono)', flexShrink: 0, paddingTop: 2, borderLeft: tag ? `3px solid ${tag}` : '3px solid transparent', paddingRight: 6 }}>{globalIdx + 1}</div>
              ); })()}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginBottom: 4 }}>
                  <div onClick={() => jumpToScene(globalIdx)} title="Open this scene in the script" style={{ fontSize: 13, fontWeight: 700, color: TYPE_COLORS.slug, textTransform: 'var(--caps)', cursor: 'pointer' }}>{scene.text}</div>
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    {paletteFor === globalIdx
                      ? CARD_COLORS.map(color => {
                        const active = sceneColors[globalIdx] === color;
                        return (
                        <button
                          key={color}
                          type="button"
                          title={active ? 'Remove tag' : 'Tag scene'}
                          aria-label={`${active ? 'Remove' : 'Set'} scene colour ${color}`}
                          aria-pressed={active}
                          onClick={() => { tagScene(globalIdx, color); setPaletteFor(null); }}
                          // The button is the touch target (44 pt on a phone, by the global rule); the visible dot stays small inside it.
                          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 'none', cursor: 'pointer', padding: 0 }}
                        >
                          <span aria-hidden style={{ width: active ? 14 : 10, height: active ? 14 : 10, borderRadius: '50%', background: color, border: active ? '2px solid #fff' : '1px solid rgba(var(--ink-rgb), 0.1)', transition: 'all 0.15s' }} />
                        </button>
                      ); })
                      : (
                        <button
                          type="button"
                          title="Tag this scene with a colour"
                          aria-label={sceneColors[globalIdx] ? `Scene colour ${sceneColors[globalIdx]}. Change` : 'Tag scene with a colour'}
                          aria-expanded={false}
                          onClick={() => setPaletteFor(globalIdx)}
                          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 'none', cursor: 'pointer', padding: 0 }}
                        >
                          <span aria-hidden style={{ width: 14, height: 14, borderRadius: '50%', boxSizing: 'border-box', background: sceneColors[globalIdx] || 'transparent', border: sceneColors[globalIdx] ? '2px solid #fff' : '1.5px dashed rgba(var(--ink-rgb), 0.35)' }} />
                        </button>
                      )}
                  </div>
                </div>
                {sceneNotes[globalIdx] && <div style={{ fontSize: 12, color: 'var(--fg-muted)', marginBottom: 4, fontStyle: 'italic' }}>“{sceneNotes[globalIdx]}”</div>}
                {actionPreview && <div style={{ fontSize: 12, color: 'var(--fg-dim)', marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{actionPreview}</div>}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {sceneChars.map(c => (<span key={c} style={{ fontSize: 11, background: 'color-mix(in srgb, var(--warn) 10%, transparent)', color: TYPE_COLORS.character, padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>{c}</span>))}
                </div>
              </div>
              <div style={{ fontSize: 11, color: 'var(--fg-muted)', fontFamily: 'var(--mono)', flexShrink: 0, textAlign: 'right', paddingTop: 2 }}>{wc}w</div>
            </motion.div>
          );
        })
      )}
    </div>
  );
}
