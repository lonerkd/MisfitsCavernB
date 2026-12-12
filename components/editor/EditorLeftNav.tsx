'use client';

import { moveTarget, focusMoved } from '@/lib/util/reorderKeys';
import React, { useEffect, useRef, useState } from 'react';
import { Plus, FileUp, Book } from 'lucide-react';
import type { ScriptLine } from '@/lib/scriptos/types';
import type { StoredScript, ScriptChoice } from '@/lib/scriptos/storage';
import { readable } from '@/lib/util/color';
import { Input } from '@/components/ui/Input';

export interface EditorLeftNavProps {
  scripts: StoredScript[];
  scriptChoices: ScriptChoice[];
  /** Opens a script just created (sets the address and the remembered choice, like picking it). */
  onCreated: (s: StoredScript) => void;
  currentScriptId: string | null;
  onOpenScript: (id: string) => void;
  setScripts: React.Dispatch<React.SetStateAction<StoredScript[]>>;
  createNewScript: (title: string, initialContent?: string) => Promise<StoredScript | null>;
  setCurrentScript: (s: StoredScript) => void;
  setContent: (v: string) => void;
  toast: (msg: string, kind?: any) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  showTitleEditor: boolean;
  setShowTitleEditor: (v: boolean) => void;
  templates: Record<string, string>;
  scenesList: ScriptLine[];
  sceneWordCounts: number[];
  currentSceneIdx: number;
  sceneTypeColor: (scene: ScriptLine) => string;
  getSceneType: (scene: ScriptLine) => { isInt: boolean; isExt: boolean; isDay: boolean; isNight: boolean };
  sceneCharMap: string[][];
  actStructure: { act2Start: number; act3Start: number; [k: string]: number };
  jumpToScene: (sceneIndex: number) => void;
  reorderScenes: (from: number, to: number) => void;
  dragSceneIdx: number | null;
  setDragSceneIdx: (i: number | null) => void;
  dropSceneIdx: number | null;
  setDropSceneIdx: (i: number | null) => void;
}

export function EditorLeftNav({
  scripts, setScripts, createNewScript, scriptChoices, currentScriptId, onOpenScript, onCreated, toast,
  fileInputRef, handleImportFile, showTitleEditor, setShowTitleEditor, templates: TEMPLATES,
  scenesList, sceneWordCounts, currentSceneIdx, sceneTypeColor, getSceneType,
  sceneCharMap, actStructure,
  jumpToScene, reorderScenes, dragSceneIdx, setDragSceneIdx, dropSceneIdx, setDropSceneIdx,
}: EditorLeftNavProps) {
  const openImport = () => fileInputRef.current?.click();
  // Long-script jump (S4): type a scene number or a piece of the heading;
  // the map narrows, Enter jumps to the first match. 184 scenes is a list
  // you search, not a list you scroll.
  const [sceneJump, setSceneJump] = useState('');
  const jumpQ = sceneJump.trim().toLowerCase();
  const sceneMatches = (scene: ScriptLine, i: number) =>
    !jumpQ || String(i + 1) === jumpQ || scene.text.toLowerCase().includes(jumpQ);
  // The map follows the caret: the current scene stays in view as writing
  // crosses scenes (block: 'nearest' — no jump while it is already visible).
  const mapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (jumpQ) return;
    mapRef.current?.querySelector('[data-current-scene="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [currentSceneIdx, jumpQ]);
  const toggleTitleEditor = () => setShowTitleEditor(!showTitleEditor);
  return (
    <>
              <div style={{ padding: '14px 14px 12px', borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)' }}>
                <button onClick={async () => {
                  const s = await createNewScript('Untitled Script');
                  if (s) {
                    setScripts([...scripts, s]);
                    onCreated(s);
                    toast('New script created', 'success');
                  } else {
                    toast('Could not create script — check your connection', 'error');
                  }
                }} style={{
                  width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                  background: 'rgba(var(--ink-rgb), 0.04)', border: '1px solid rgba(var(--ink-rgb), 0.08)',
                  padding: '8px 12px', borderRadius: 8, color: 'var(--fg-muted)',
                  fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)',
                  cursor: 'pointer', transition: 'background 0.2s, color 0.2s',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.08)'; e.currentTarget.style.color = 'var(--fg)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.04)'; e.currentTarget.style.color = 'var(--fg-muted)'; }}
                >
                  <Plus size={12} /> New Script
                </button>

                <div style={{ display: 'flex', gap: 6, marginTop: 7 }}>
                  {[
                    { icon: FileUp, label: 'Import' },
                    { icon: Book,   label: 'Title' },
                  ].map(({ icon: Icon, label }) => (
                    <button key={label} onClick={label === 'Import' ? openImport : toggleTitleEditor} style={{
                      flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                      background: 'transparent', border: '1px solid var(--hairline)',
                      padding: '6px', borderRadius: 8,
                      color: 'var(--fg-dim)', fontFamily: 'var(--mono)', fontSize: 11,
                      letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', cursor: 'pointer',
                      transition: 'border-color 0.2s, color 0.2s',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(var(--ink-rgb), 0.14)'; e.currentTarget.style.color = 'var(--fg-muted)'; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(var(--ink-rgb), 0.06)'; e.currentTarget.style.color = 'var(--fg-dim)'; }}
                    >
                      <Icon size={11} /> {label}
                    </button>
                  ))}
                </div>

                <input ref={fileInputRef} type="file" accept=".fountain,.txt,.fdx,.pdf,.highland" onChange={handleImportFile} style={{ display: 'none' }} />

                <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', marginTop: 14, marginBottom: 7 }}>Templates</div>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {Object.keys(TEMPLATES).filter(k => k !== 'blank').map(key => (
                    <button key={key} onClick={async () => {
                      const s = await createNewScript(key.charAt(0).toUpperCase() + key.slice(1), TEMPLATES[key]);
                      if (s) {
                        setScripts(prev => [...prev, s]);
                        onCreated(s);
                        toast(`Created from "${key}" template`, 'success');
                      } else {
                        toast('Could not create script', 'error');
                      }
                    }} style={{
                      fontSize: 11, padding: '4px 9px',
                      background: 'transparent',
                      border: '1px solid rgba(var(--ink-rgb), 0.07)',
                      borderRadius: 8, color: 'var(--fg-dim)',
                      cursor: 'pointer', textTransform: 'capitalize',
                      fontFamily: 'var(--mono)', letterSpacing: 'var(--caps-track)',
                      transition: 'border-color 0.2s, color 0.2s',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(var(--accent-rgb), 0.3)'; e.currentTarget.style.color = 'var(--accent)'; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(var(--ink-rgb), 0.07)'; e.currentTarget.style.color = 'var(--fg-dim)'; }}
                    >{key}</button>
                  ))}
                </div>
              </div>

              {scriptChoices.length > 1 && (
                <nav aria-label="Screenplays" style={{ padding: '10px 10px 4px', borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)', maxHeight: 200, overflowY: 'auto' }}>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', marginBottom: 6, paddingLeft: 4, display: 'flex', justifyContent: 'space-between' }}>
                    <span>Screenplays</span><span>{scriptChoices.length}</span>
                  </div>
                  {scriptChoices.map((c) => {
                    const on = c.id === currentScriptId;
                    return (
                      <button key={c.id} type="button" aria-current={on ? 'true' : undefined} onClick={() => onOpenScript(c.id)}
                        style={{ display: 'block', width: '100%', textAlign: 'left', padding: '7px 8px', marginBottom: 2, borderRadius: 8, cursor: 'pointer', fontSize: 13, fontFamily: 'var(--sans)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          border: `1px solid ${on ? 'var(--accent)' : 'transparent'}`, background: on ? 'rgba(var(--ink-rgb), 0.06)' : 'transparent', color: on ? 'var(--fg)' : 'var(--fg-muted)' }}>
                        {c.title || 'Untitled'}
                      </button>
                    );
                  })}
                </nav>
              )}

              <div ref={mapRef} style={{ flex: 1, overflowY: 'auto', padding: '10px 10px 20px' }}>
                <div style={{
                  fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)',
                  textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', marginBottom: 10, paddingLeft: 4,
                  display: 'flex', justifyContent: 'space-between',
                }}>
                  <span>Story Map</span>
                  <span style={{ color: 'var(--fg-dim)' }}>{scenesList.length} sc</span>
                </div>

                {scenesList.length > 12 && (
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
                    placeholder="Jump to scene… (number or place)"
                    style={{ marginBottom: 10 }}
                  />
                )}

                {scenesList.length === 0 && (
                  <div style={{ fontSize: 11, color: 'var(--fg-dim)', fontFamily: 'var(--serif)', fontStyle: 'italic', padding: '8px 4px' }}>
                    Start writing to see your story map.
                  </div>
                )}

                {(() => {
                  const maxWc = Math.max(...sceneWordCounts, 1);
                  return scenesList.map((scene, i) => {
                    if (!sceneMatches(scene, i)) return null;
                    const isActive = i === currentSceneIdx;
                    const wc = sceneWordCounts[i] || 0;
                    const barPct = Math.max(8, Math.round((wc / maxWc) * 100));
                    const color = sceneTypeColor(scene);
                    const { isInt, isExt, isDay, isNight } = getSceneType(scene);
                    const chars = sceneCharMap[i] || [];
                    const typeLabel = `${isInt ? 'I' : isExt ? 'E' : '?'}/${isDay ? 'D' : isNight ? 'N' : '?'}`;

                    const isAct2Start = i + 1 === actStructure.act2Start && scenesList.length > 2;
                    const isAct3Start = i + 1 === actStructure.act3Start && scenesList.length > 2;

                    return (
                      <React.Fragment key={scene.id}>
                        {(isAct2Start || isAct3Start) && (
                          <div style={{
                            display: 'flex', alignItems: 'center', gap: 6,
                            margin: '6px 0 4px', paddingLeft: 4,
                          }}>
                            <div style={{ flex: 1, height: 1, background: 'rgba(var(--ink-rgb), 0.08)' }} />
                            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', flexShrink: 0 }}>
                              Act {isAct2Start ? 'II' : 'III'}
                            </span>
                            <div style={{ flex: 1, height: 1, background: 'rgba(var(--ink-rgb), 0.08)' }} />
                          </div>
                        )}

                        <button
                          data-current-scene={isActive ? 'true' : undefined}
                          onClick={() => jumpToScene(i)}
                          draggable
                          data-reorder="nav" data-index={i}
                          onKeyDown={e => { const to = moveTarget(e.key, e.altKey, i, scenesList.length); if (to === null) return; e.preventDefault(); reorderScenes(i, to); focusMoved('nav', to); }}
                          title="Drag, or Alt + ↑/↓, to reorder · click to jump to this scene"
                          onDragStart={e => { setDragSceneIdx(i); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; }}
                          onDragOver={e => { e.preventDefault(); if (dropSceneIdx !== i) setDropSceneIdx(i); }}
                          onDragEnd={() => { setDragSceneIdx(null); setDropSceneIdx(null); }}
                          onDrop={e => { e.preventDefault(); if (dragSceneIdx !== null && dragSceneIdx !== i) reorderScenes(dragSceneIdx, i); setDragSceneIdx(null); setDropSceneIdx(null); }}
                          style={{
                            width: '100%', textAlign: 'left', padding: '10px',
                            marginBottom: 4,
                            background: isActive ? 'rgba(var(--ink-rgb), 0.04)' : dropSceneIdx === i && dragSceneIdx !== null && dragSceneIdx !== i ? 'rgba(var(--ink-rgb), 0.05)' : 'transparent',
                            border: '1px solid',
                            borderColor: isActive ? 'rgba(var(--ink-rgb), 0.1)' : 'transparent',
                            borderRadius: 8, cursor: 'grab',
                            borderLeft: `3px solid ${isActive ? color : dropSceneIdx === i && dragSceneIdx !== i ? color : 'transparent'}`,
                            boxShadow: isActive ? '0 4px 12px rgba(var(--scrim-rgb), 0.2)' : 'none',
                            opacity: dragSceneIdx === i ? 0.4 : 1,
                            contentVisibility: 'auto', containIntrinsicSize: 'auto 72px',
                            transition: 'border-color 0.25s, background 0.18s, opacity 0.2s, box-shadow 0.2s',
                          }}
                          onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.02)'; }}
                          onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                            <span style={{
                              fontFamily: 'var(--mono)', fontSize: 11, color: readable(color),
                              flexShrink: 0, fontWeight: 600
                            }}>{typeLabel}</span>
                            <span style={{
                              fontFamily: 'var(--mono)', fontSize: 11,
                              color: isActive ? 'var(--fg)' : 'rgba(var(--fg-rgb), 0.7)',
                              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                              textTransform: 'var(--caps)', flex: 1, letterSpacing: 'var(--caps-track)'
                            }}>
                              {scene.text.replace(/^(INT\.|EXT\.|INT\/EXT\.)\s*/i, '')}
                            </span>
                            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', flexShrink: 0}}>
                              {wc > 0 ? `${wc}w` : ''}
                            </span>
                          </div>

                          <div style={{ height: 3, background: 'var(--fill)', borderRadius: 4, marginBottom: 8, overflow: 'hidden' }}>
                            <div style={{
                              height: '100%', width: `${barPct}%`,
                              background: isActive ? color : `${color}88`,
                              borderRadius: 4, transition: 'width 0.4s',
                              boxShadow: isActive ? `0 0 6px ${color}` : 'none'
                            }} />
                          </div>

                          {chars.length > 0 && (
                            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                              {chars.slice(0, 4).map(c => (
                                <span key={c} style={{
                                  fontFamily: 'var(--mono)', fontSize: 11,
                                  color: isActive ? 'var(--fg)' : 'var(--fg-dim)', background: 'rgba(var(--ink-rgb), 0.05)',
                                  padding: '2px 6px', borderRadius: 4,
                                  overflow: 'hidden', maxWidth: 65,
                                  textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                  border: '1px solid rgba(var(--ink-rgb), 0.03)'
                                }}>
                                  {c.split(' ')[0]}
                                </span>
                              ))}
                              {chars.length > 4 && (
                                <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>+{chars.length - 4}</span>
                              )}
                            </div>
                          )}
                        </button>
                      </React.Fragment>
                    );
                  });
                })()}
              </div>
    </>
  );
}
