'use client';

import { moveTarget, focusMoved } from '@/lib/util/reorderKeys';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, ChevronDown, Rows3, Rows2 } from 'lucide-react';
import type { ScriptLine } from '@/lib/scriptos/types';
import { readable } from '@/lib/util/color';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { sceneLocation, sceneTypeLabel, sceneTypes } from '@/lib/scriptos/sceneVisuals';
import { formatEighths, formatRuntime } from '@/lib/scriptos/timing';

export interface EditorLeftNavProps {
  /** Create + open a script (blank/template), flushing the open one first. */
  onCreateScript: (title: string, initialContent?: string) => void;
  onImportScript: () => void;
  onTitlePage: () => void;
  templateChoices: { key: string; label: string; description: string; content: string }[];
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  scenesList: ScriptLine[];
  sceneWordCounts: number[];
  /** The number each scene carries (12A on a locked script); 1, 2, 3 when not given. */
  sceneLabels?: string[];
  sceneRuntimes?: number[];
  sceneEighths?: number[];
  currentSceneIdx: number;
  sceneTypeColor: (scene: ScriptLine) => string;
  sceneCharMap: string[][];
  actStructure: { act2Start: number; act3Start: number; [k: string]: number };
  jumpToScene: (sceneIndex: number) => void;
  reorderScenes: (from: number, to: number) => void;
  dragSceneIdx: number | null;
  setDragSceneIdx: (i: number | null) => void;
  dropSceneIdx: number | null;
  setDropSceneIdx: (i: number | null) => void;
}

/**
 * The left panel is Scenes (Dec 12): navigation first, creation behind one
 * New menu. Script switching lives in the header identity block; this panel
 * no longer leads with a new-script form above a 184-scene list. Cards say
 * the scene number, the location with its qualifier, INT · NIGHT in words,
 * pages/runtime, and speakers at natural width.
 */
export function EditorLeftNav({
  onCreateScript, onImportScript, onTitlePage, templateChoices,
  fileInputRef, handleImportFile,
  scenesList, sceneWordCounts, sceneLabels, sceneRuntimes = [], sceneEighths = [], currentSceneIdx, sceneTypeColor,
  sceneCharMap, actStructure,
  jumpToScene, reorderScenes, dragSceneIdx, setDragSceneIdx, dropSceneIdx, setDropSceneIdx,
}: EditorLeftNavProps) {
  const [sceneJump, setSceneJump] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const jumpQ = sceneJump.trim().toLowerCase();
  // Scene filter (INT/EXT, DAY/NIGHT) and card density. Density is a device
  // preference (localStorage), the rail's own width can force compact.
  const [typeFilter, setTypeFilter] = useState<'' | 'INT' | 'EXT'>('');
  const [timeFilter, setTimeFilter] = useState<'' | 'DAY' | 'NIGHT'>('');
  const [density, setDensity] = useState<'comfortable' | 'compact'>(() => {
    try { return typeof window !== 'undefined' && localStorage.getItem('mc_scene_density') === 'compact' ? 'compact' : 'comfortable'; } catch { return 'comfortable'; }
  });
  const [narrow, setNarrow] = useState(false);
  const chooseDensity = (d: 'comfortable' | 'compact') => {
    setDensity(d);
    try { localStorage.setItem('mc_scene_density', d); } catch { /* device-level only; ignore */ }
  };
  const types = useMemo(() => sceneTypes(scenesList), [scenesList]);
  const filtering = Boolean(typeFilter || timeFilter);
  const passesFilter = (scene: ScriptLine, i: number) => {
    if (!filtering) return true;
    const label = sceneTypeLabel(scene, types[i]).toUpperCase();
    return (!typeFilter || label.startsWith(typeFilter)) && (!timeFilter || label.endsWith(timeFilter));
  };
  const sceneMatches = (scene: ScriptLine, i: number) =>
    passesFilter(scene, i) && (!jumpQ || (sceneLabels?.[i] ?? String(i + 1)).toLowerCase() === jumpQ || scene.text.toLowerCase().includes(jumpQ)
    || (sceneCharMap[i] || []).some((c) => c.toLowerCase().includes(jumpQ))
    || sceneTypeLabel(scene, types[i]).toLowerCase().includes(jumpQ));
  const matchCount = jumpQ || filtering ? scenesList.filter(sceneMatches).length : scenesList.length;

  const mapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = mapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < 200));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const compact = density === 'compact' || narrow;
  useEffect(() => {
    if (jumpQ) return;
    const el = mapRef.current?.querySelector('[data-current-scene="true"]');
    if (el && 'scrollIntoView' in el) el.scrollIntoView({ block: 'nearest' });
  }, [currentSceneIdx, jumpQ]);

  // First names, with a surname initial when two speakers share one.
  const firstNameCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const chars of sceneCharMap) for (const c of chars) {
      const first = c.split(' ')[0];
      counts.set(first, (counts.get(first) ?? 0) + 1);
    }
    return counts;
  }, [sceneCharMap]);
  const chipName = (c: string) => {
    const parts = c.split(' ');
    return parts.length > 1 && (firstNameCounts.get(parts[0]) ?? 0) > 1
      ? `${parts[0]} ${parts[1][0]}.`
      : parts[0];
  };

  const chipStyle = (on: boolean): React.CSSProperties => ({
    minHeight: 26, height: 26, padding: '0 8px', borderRadius: 9999, fontSize: 11, fontWeight: 600,
    fontFamily: 'var(--mono)', border: '1px solid var(--line)',
    background: on ? 'rgba(var(--ink-rgb), 0.1)' : 'transparent', color: on ? 'var(--fg)' : 'var(--fg-dim)',
  });

  const menuRow: React.CSSProperties = {
    display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left',
    padding: '8px 10px', background: 'transparent', border: 'none', color: 'var(--fg)',
    fontSize: 13, cursor: 'pointer', borderRadius: 8, height: 'auto', minHeight: 40,
    justifyContent: 'flex-start',
  };

  return (
    <>
      <div style={{ padding: '12px 12px 10px', borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)', position: 'relative' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>
            Scenes · {scenesList.length}
          </span>
          <Button variant="ghost" size="sm" aria-haspopup="menu" aria-expanded={newOpen}
            onClick={() => setNewOpen((o) => !o)}
            style={{ minHeight: 30, padding: '0 10px', borderRadius: 9999, border: '1px solid var(--line)', fontSize: 12, fontWeight: 600 }}>
            <Plus size={14} aria-hidden /> New <ChevronDown size={14} aria-hidden />
          </Button>
        </div>
        {newOpen && (
          <div role="menu" aria-label="New script" style={{
            position: 'absolute', top: '100%', right: 12, zIndex: 30, minWidth: 260, maxWidth: '92%',
            background: 'var(--surface)', border: '1px solid rgba(var(--ink-rgb), 0.1)', borderRadius: 14,
            padding: 6,
          }}>
            <Button variant="ghost" size="sm" role="menuitem" style={menuRow}
              onClick={() => { setNewOpen(false); onCreateScript('Untitled Script'); }}>
              Blank script
            </Button>
            {templateChoices.map((t) => (
              <Button key={t.key} variant="ghost" size="sm" role="menuitem" style={menuRow}
                onClick={() => { setNewOpen(false); onCreateScript(t.label, t.content); }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block' }}>From template: {t.label}</span>
                  <span style={{ display: 'block', fontSize: 11, color: 'var(--fg-dim)' }}>{t.description}</span>
                </span>
              </Button>
            ))}
            <Button variant="ghost" size="sm" role="menuitem" style={menuRow}
              onClick={() => { setNewOpen(false); onImportScript(); }}>
              Import… <span style={{ fontSize: 11, color: 'var(--fg-dim)' }}>.fountain .txt .fdx .pdf .highland .celtx</span>
            </Button>
            <Button variant="ghost" size="sm" role="menuitem" style={menuRow}
              onClick={() => { setNewOpen(false); onTitlePage(); }}>
              Title page…
            </Button>
          </div>
        )}
        <input ref={fileInputRef} type="file" accept=".fountain,.txt,.fdx,.pdf,.highland,.celtx" onChange={handleImportFile} style={{ display: 'none' }} />

        {scenesList.length > 2 && (
          <div role="group" aria-label="Filter scenes" style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
            {(['INT', 'EXT'] as const).map((t) => (
              <Button key={t} variant="ghost" size="sm" aria-pressed={typeFilter === t}
                onClick={() => setTypeFilter(typeFilter === t ? '' : t)}
                style={chipStyle(typeFilter === t)}>{t}</Button>
            ))}
            {(['DAY', 'NIGHT'] as const).map((t) => (
              <Button key={t} variant="ghost" size="sm" aria-pressed={timeFilter === t}
                onClick={() => setTimeFilter(timeFilter === t ? '' : t)}
                style={chipStyle(timeFilter === t)}>{t === 'DAY' ? 'Day' : 'Night'}</Button>
            ))}
            <span style={{ flex: 1 }} />
            <Button variant="ghost" size="sm" aria-pressed={density === 'compact'}
              aria-label={density === 'compact' ? 'Show roomy scene cards' : 'Show compact scene cards'}
              title={density === 'compact' ? 'Roomy cards' : 'Compact cards'}
              onClick={() => chooseDensity(density === 'compact' ? 'comfortable' : 'compact')}
              style={{ ...chipStyle(false), padding: '0 6px' }}>
              {density === 'compact' ? <Rows2 size={14} aria-hidden /> : <Rows3 size={14} aria-hidden />}
            </Button>
          </div>
        )}
        {filtering && (
          <div aria-live="polite" style={{ fontSize: 11, color: 'var(--fg-dim)', marginTop: 4 }}>
            <span>{matchCount} of {scenesList.length} scenes</span>
            {' · '}<Button variant="ghost" size="sm" onClick={() => { setTypeFilter(''); setTimeFilter(''); }}
              style={{ minHeight: 20, height: 20, padding: '0 4px', fontSize: 11, textDecoration: 'underline' }}>Clear</Button>
          </div>
        )}
        {scenesList.length > 12 && (
          <div style={{ marginTop: 10 }}>
            <Input
              size="sm"
              aria-label="Jump to scene"
              value={sceneJump}
              onChange={(e) => setSceneJump(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const i = scenesList.findIndex((sc, idx) => sceneMatches(sc, idx));
                  if (i >= 0) { jumpToScene(i); setSceneJump(''); }
                }
                if (e.key === 'Escape') setSceneJump('');
              }}
              placeholder="Jump to scene… (number, place, character)"
            />
            {jumpQ && !filtering && (
              <div aria-live="polite" style={{ fontSize: 11, color: 'var(--fg-dim)', marginTop: 4 }}>
                {matchCount} of {scenesList.length} scenes
              </div>
            )}
          </div>
        )}
      </div>

      <div ref={mapRef} style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '10px 10px 20px', minHeight: 0 }}>
        {scenesList.length > 0 && filtering && matchCount === 0 && (
          <div style={{ fontSize: 11, color: 'var(--fg-dim)', padding: '8px 4px' }}>No scene matches that filter.</div>
        )}
        {scenesList.length === 0 && (
          <div style={{ fontSize: 11, color: 'var(--fg-dim)', fontFamily: 'var(--serif)', fontStyle: 'italic', padding: '8px 4px' }}>
            Start writing to see your scenes.
          </div>
        )}

        {scenesList.map((scene, i) => {
          if (!sceneMatches(scene, i)) return null;
          const isActive = i === currentSceneIdx;
          const color = sceneTypeColor(scene);
          const chars = sceneCharMap[i] || [];
          const location = sceneLocation(scene);
          const meta = [
            sceneTypeLabel(scene, types[i]),
            sceneEighths[i] ? `${formatEighths(sceneEighths[i])} pg` : '',
            sceneRuntimes[i] ? formatRuntime(sceneRuntimes[i]) : (sceneWordCounts[i] ? `${sceneWordCounts[i]}w` : ''),
          ].filter(Boolean).join(' · ');
          const isAct2Start = i + 1 === actStructure.act2Start && scenesList.length > 2;
          const isAct3Start = i + 1 === actStructure.act3Start && scenesList.length > 2;

          return (
            <React.Fragment key={scene.id}>
              {(isAct2Start || isAct3Start) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, margin: '6px 0 4px', paddingLeft: 4 }}>
                  <div style={{ flex: 1, height: 1, background: 'rgba(var(--ink-rgb), 0.08)' }} />
                  <span title="Estimated from word count, not set by you" style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', flexShrink: 0 }}>
                    ≈ Act {isAct2Start ? 'II' : 'III'} (by length)
                  </span>
                  <div style={{ flex: 1, height: 1, background: 'rgba(var(--ink-rgb), 0.08)' }} />
                </div>
              )}

              <button
                data-current-scene={isActive ? 'true' : undefined}
                onClick={() => jumpToScene(i)}
                draggable
                data-reorder="nav" data-index={i}
                onKeyDown={(e) => { const to = moveTarget(e.key, e.altKey, i, scenesList.length); if (to === null) return; e.preventDefault(); reorderScenes(i, to); focusMoved('nav', to); }}
                title={`${scene.text} — drag, or Alt + ↑/↓, to reorder · click to jump`}
                onDragStart={(e) => { setDragSceneIdx(i); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; }}
                onDragOver={(e) => { e.preventDefault(); if (dropSceneIdx !== i) setDropSceneIdx(i); }}
                onDragEnd={() => { setDragSceneIdx(null); setDropSceneIdx(null); }}
                onDrop={(e) => { e.preventDefault(); if (dragSceneIdx !== null && dragSceneIdx !== i) reorderScenes(dragSceneIdx, i); setDragSceneIdx(null); setDropSceneIdx(null); }}
                style={{
                  width: '100%', textAlign: 'left', padding: compact ? '5px 10px' : '9px 10px', marginBottom: compact ? 2 : 4,
                  background: isActive ? 'rgba(var(--ink-rgb), 0.04)' : dropSceneIdx === i && dragSceneIdx !== null && dragSceneIdx !== i ? 'rgba(var(--ink-rgb), 0.05)' : 'transparent',
                  border: '1px solid',
                  borderColor: isActive ? 'rgba(var(--ink-rgb), 0.1)' : 'transparent',
                  borderRadius: 8, cursor: 'grab',
                  borderLeft: `3px solid ${isActive ? color : dropSceneIdx === i && dragSceneIdx !== i ? color : 'transparent'}`,
                  opacity: dragSceneIdx === i ? 0.4 : 1,
                  contentVisibility: 'auto', containIntrinsicSize: 'auto 72px',
                }}
              >
                <span style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                  {/* The button's name is its own content (no aria-label to disagree with it): "Scene 1: <heading> …". */}
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 700, color: readable(color), flexShrink: 0, minWidth: 22 }}>
                    <span className="sr-only">Scene</span>{' '}{sceneLabels?.[i] ?? i + 1}<span className="sr-only">:</span>{' '}
                  </span>
                  <span style={{
                    fontFamily: 'var(--mono)', fontSize: 11, lineHeight: 1.45,
                    color: isActive ? 'var(--fg)' : 'rgba(var(--fg-rgb), 0.78)',
                    textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)',
                    display: '-webkit-box', WebkitLineClamp: isActive ? 4 : compact ? 1 : 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                  }}>
                    {location}
                  </span>
                </span>
                {!compact && (
                  <span style={{ display: 'block', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', margin: '4px 0 0 32px' }}>
                    {meta}
                  </span>
                )}
                {chars.length > 0 && !compact && (
                  <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap', margin: '6px 0 0 32px' }}>
                    {chars.slice(0, 4).map((c) => (
                      <span key={c} title={c} style={{
                        fontFamily: 'var(--mono)', fontSize: 11,
                        color: isActive ? 'var(--fg)' : 'var(--fg-dim)', background: 'rgba(var(--ink-rgb), 0.05)',
                        padding: '2px 6px', borderRadius: 4,
                        border: '1px solid rgba(var(--ink-rgb), 0.03)',
                      }}>
                        {chipName(c)}
                      </span>
                    ))}
                    {chars.length > 4 && (
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>+{chars.length - 4}</span>
                    )}
                  </span>
                )}
              </button>
            </React.Fragment>
          );
        })}
      </div>
    </>
  );
}
