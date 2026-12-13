'use client';

import { readable } from '@/lib/util/color';
import { Lamp } from '@/components/ui/DiscSwitch';
import { TabStrip } from '@/components/ui/TabStrip';
import { Button } from '@/components/ui/Button';
import { FadeClamp } from '@/components/ui/fades';
import React, { useState } from 'react';
import type { LiveRows } from '@/lib/studio/live';
import { addToStash, removeFromStash, type StashItem } from '@/lib/scriptos/stash';
import { undoableDelete } from '@/lib/os/undo-rows';
import { StashTrigger } from './StashTrigger';
import { Wand2, History, AlertCircle, Bookmark, Settings, Tags, BarChart3, ChevronDown, ChevronRight, Music, Lightbulb, Images, StickyNote } from 'lucide-react';
import type { ScriptLine } from '@/lib/scriptos/types';
import { REVISION_COLORS, type Revision } from '@/lib/scriptos/revisions';
import { slugPlace } from '@/lib/scriptos/rename';
import { formatRuntime } from '@/lib/scriptos/timing';
import type { GutterItem } from '@/lib/film/gutter';

/** The rail's four sections: the scene (card, tools, breakdown, references), sound, the script (insights, history), notes. */
/** A labelled on/off switch: a real button with state (role="switch"), 44 pt tall, the state drawn as well
    as announced — drawn by the suite's one disc (components/ui/DiscSwitch), like every other on/off. */
export function ViewToggle({ label, hint, on, set }: { label: string; hint?: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)}
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44, width: '100%', padding: '0 4px', background: 'transparent', border: 'none', textAlign: 'left', color: 'var(--fg)', cursor: 'pointer' }}>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 13 }}>{label}</span>
        {hint && <span style={{ fontSize: 11, color: 'var(--fg-muted)' }}>{hint}</span>}
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <Lamp on={on} />
        <span aria-hidden style={{ fontSize: 11, fontWeight: 600, minWidth: 16, color: on ? 'var(--fg)' : 'var(--fg-dim)' }}>{on ? 'On' : 'Off'}</span>
      </span>
    </button>
  );
}

export type RightPanelTab = 'scene' | 'audio' | 'script' | 'notes';

export interface EditorRightPanelsProps {
  /** Hide the Breakdown tab until the project reaches it (see lib/os/progress). */
  showBreakdown?: boolean;
  /** When in the story the scene being written is, and its shoot day (the gutter's item for it). */
  currentStory?: GutterItem | null;
  rightPanel: RightPanelTab;
  setRightPanel: (p: RightPanelTab) => void;
  activeView: string;
  currentSceneIdx: number;
  scenesList: ScriptLine[];
  getSceneType: (scene: ScriptLine) => { isInt: boolean; isExt: boolean; isDay: boolean; isNight: boolean };
  sceneTypeColor: (scene: ScriptLine) => string;
  sceneWordCounts: number[];
  /** Per scene, by index in scenesList: the timing module's runtime in seconds — the one time estimate, as everywhere else. */
  sceneRuntimes: number[];
  sceneCharMap: string[][];
  insertElement: (type: string) => void;
  /** Today's words, streak, sprint and badges (components/editor/WritingLoop). */
  writingPanel: React.ReactNode;
  typewriterMode: boolean;
  setTypewriterMode: (v: boolean) => void;
  nightModePreview: boolean;
  setNightModePreview: (v: boolean) => void;
  /** Rename a place everywhere: its scene headings in the text and its location record. Resolves to a sentence when it cannot. */
  onRenamePlace?: (from: string, to: string) => Promise<string | null>;
  /** The project's existing places, offered in the rename field: naming one of them folds this place into it. */
  loadPlaceNames?: () => Promise<string[]>;
  handleLockRevision: () => void;
  revisions: Revision[];
  onViewRevision: (revisionId: string) => void;
  /** Open the two-version comparison (any revision against another or the draft). */
  onCompare?: () => void;
  /** Branches of the open script and merging them (`ScriptBranches`), under the revisions. */
  branchesPanel?: React.ReactNode;
  setContent: (v: string) => void;
  toast: (msg: string, kind?: any) => void;
  showSceneNumbers: boolean;
  setShowSceneNumbers: (v: boolean) => void;
  showWatermark: boolean;
  setShowWatermark: (v: boolean) => void;
  lintIssues: { type: string; message: string; rule?: string; line?: number }[];
  /** Validation issue → caret on its line. */
  onJumpToLine?: (line: number) => void;
  stash: LiveRows<StashItem>;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  currentScript: { title?: string, id?: string } | null;
  /** The current scene's references panel (rendered by the page, which owns the scene index). */
  referencesPanel?: React.ReactNode;
  notesPanel?: React.ReactNode;
  /** The scene's tagged music (components/editor/SceneMusic), shown on the Scene section. */
  sceneMusic?: React.ReactNode;
  /** The sound desk (table read, music for the scene, saved tracks), built by the page. */
  soundPanel?: React.ReactNode;
  breakdownPanel?: React.ReactNode;
  /** Lock or unlock the scene numbers (`SceneNumberLock`), under the Scene Numbers switch. */
  sceneNumberPanel?: React.ReactNode;
  readingPanel?: React.ReactNode;
  /** The script's analytics (components/editor/ScriptAnalytics): the old centre Stats view. */
  analyticsPanel?: React.ReactNode;
  /** Open Analytics on arrival (a deep link that points at the character numbers). Default closed: the Script rail de-stacked (3.70). */
  analyticsInitiallyOpen?: boolean;
}

function SectionHeader({
  icon: Icon, label, count, color = 'var(--fg)', open, onToggle, right,
}: {
  icon: React.ComponentType<{ size?: number | string }>;
  label: string;
  count?: number | null;
  color?: string;
  open: boolean;
  onToggle: () => void;
  right?: React.ReactNode;
}) {
  return (
    // Whole-card click (owner Dec 3: the whole card is the button), but the header's own actions (Compare, Lock, + Add) keep their clicks: a button may not hold buttons, so the card forwards only clicks that land on no control.
    <div
      onClick={(e) => { if (!(e.target as HTMLElement).closest('button, a, input, select, textarea')) onToggle(); }}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6,
        cursor: 'pointer', padding: '8px 10px', borderRadius: 8,
        // The tool header's language at the rail's scale: a lit surface, a hairline, an accent-tinted icon chip (and the blur when the frosted mode is on).
        background: 'linear-gradient(180deg, var(--surface), var(--surface-2))', border: '1px solid rgba(var(--fg-rgb), 0.08)',
        backdropFilter: 'var(--frost, none)', WebkitBackdropFilter: 'var(--frost, none)',
        userSelect: 'none',
      }}
      onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--border-accent)'}
      onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(var(--fg-rgb), 0.08)'}
    >
      <button type="button" aria-expanded={open} aria-label={label} onClick={onToggle}
        style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, background: 'transparent', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left', font: 'inherit', fontSize: 13, fontWeight: 600, color: 'var(--fg-strong)' }}>
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        <span aria-hidden style={{ width: 22, height: 22, borderRadius: 8, display: 'grid', placeItems: 'center', flexShrink: 0, color: 'var(--accent)', background: 'color-mix(in srgb, var(--accent) 14%, transparent)', border: '1px solid color-mix(in srgb, var(--accent) 38%, transparent)' }}><Icon size={12} /></span>
        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
        {count != null && (
          <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color }}>{count}</span>
        )}
      </button>
      {right}
    </div>
  );
}

export function EditorRightPanels({
  rightPanel, setRightPanel, activeView, currentSceneIdx, scenesList,
  getSceneType, sceneTypeColor, sceneWordCounts, sceneRuntimes, sceneCharMap, insertElement,
  writingPanel,
  typewriterMode, setTypewriterMode, nightModePreview,
  setNightModePreview, handleLockRevision, revisions, onViewRevision, onCompare, branchesPanel,
  setContent, toast, showSceneNumbers, setShowSceneNumbers, showWatermark,
  setShowWatermark, lintIssues, onJumpToLine, stash, textareaRef, currentScript,
  referencesPanel, notesPanel, sceneMusic, soundPanel, breakdownPanel, sceneNumberPanel, readingPanel, analyticsPanel, analyticsInitiallyOpen = false, showBreakdown = true, currentStory = null, onRenamePlace, loadPlaceNames,
}: EditorRightPanelsProps) {
  const [analyticsOpen, setAnalyticsOpen] = useState(analyticsInitiallyOpen);
  const [knownPlaces, setKnownPlaces] = useState<string[]>([]);
  const [placeRename, setPlaceRename] = useState<{ value: string; error: string | null; busy: boolean } | null>(null);
  const [lintOpen, setLintOpen] = useState(false);
  const [revisionsOpen, setRevisionsOpen] = useState(true);
  const [stashOpen, setStashOpen] = useState(false);
  const [sceneBreakdownOpen, setSceneBreakdownOpen] = useState(true);
  const [sceneRefsOpen, setSceneRefsOpen] = useState(true);
  const [lintFilter, setLintFilter] = useState<'all' | 'error' | 'warning' | 'info'>('all');
  const [openLintGroups, setOpenLintGroups] = useState<Record<string, boolean>>({});
  const [confirmRestore, setConfirmRestore] = useState<string | null>(null);

  const errorCount = lintIssues.filter(i => i.type === 'error').length;
  const warnCount = lintIssues.filter(i => i.type === 'warning').length;

  const TABS: [RightPanelTab, React.ComponentType<{ size?: number | string }>, string][] = [
    ['scene', Wand2, 'Scene'],
    ['audio', Music, 'Sound'],
    ['script', Lightbulb, 'Script'],
    ['notes', StickyNote, 'Notes'],
  ];

  return (
    <>
              {/* Navigation is the TabStrip language (Run B), same as the header's view strip. */}
              <TabStrip fit label="Tools" value={rightPanel} onChange={setRightPanel}
                style={{ padding: '6px 8px 0' }}
                options={TABS.map(([key, Icon, label]) => ({
                  value: key,
                  label: <><Icon size={15} aria-hidden /> {label}</>,
                }))} />

              <div style={{ padding: '16px 14px 48px', display: 'flex', flexDirection: 'column', gap: 22, flex: 1, minHeight: 0, minWidth: 0, overflowY: 'auto', overflowX: 'hidden' }}>
                {rightPanel === 'scene' && (
                  <>
                    {activeView === 'write' && currentSceneIdx >= 0 && scenesList[currentSceneIdx] && (() => {
                      const scene = scenesList[currentSceneIdx];
                      const { isInt, isExt, isDay, isNight } = getSceneType(scene);
                      const color = sceneTypeColor(scene);
                      const wc = sceneWordCounts[currentSceneIdx] || 0;
                      const chars = sceneCharMap[currentSceneIdx] || [];
                      const estTime = formatRuntime(sceneRuntimes[currentSceneIdx] ?? 0);
                      const typeTag = [isInt ? 'INT' : isExt ? 'EXT' : '', isDay ? 'DAY' : isNight ? 'NIGHT' : ''].filter(Boolean).join(' · ');
                      return (
                        <div style={{
                          background: `${color}0d`,
                          border: `1px solid ${color}28`,
                          borderRadius: 8,
                          padding: '12px 14px',
                        }}>
                          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: readable(color), marginBottom: 8 }}>
                            Now Writing · Scene {currentSceneIdx + 1}
                          </div>
                          <div style={{
                            fontFamily: 'var(--mono)', fontSize: 13, color: 'var(--fg)',
                            textTransform: 'var(--caps)', marginBottom: 10, overflowWrap: 'anywhere',
                          }} title={scene.text}>
                            {scene.text.replace(/^(INT\.|EXT\.|INT\/EXT\.)\s*/i, '')}
                          </div>
                          {onRenamePlace && slugPlace(scene.text) && (placeRename ? (
                            <form
                              style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}
                              onSubmit={async (e) => {
                                e.preventDefault();
                                if (placeRename.busy) return;
                                setPlaceRename({ ...placeRename, busy: true, error: null });
                                const problem = await onRenamePlace(slugPlace(scene.text)!, placeRename.value);
                                setPlaceRename(problem ? { ...placeRename, busy: false, error: problem } : null);
                              }}
                            >
                              <label style={{ flex: 1, minWidth: 120 }}>
                                <span className="sr-only">New name for {slugPlace(scene.text)}</span>
                                <input autoFocus list="known-places" value={placeRename.value} maxLength={80} onChange={(e) => setPlaceRename({ ...placeRename, value: e.target.value, error: null })}
                                  style={{ width: '100%', boxSizing: 'border-box', padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--fg)', fontSize: 12 }} />
                                <datalist id="known-places">{knownPlaces.map((n) => <option key={n} value={n} />)}</datalist>
                              </label>
                              <button type="submit" disabled={placeRename.busy} style={{ minHeight: 32, padding: '0 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--fg)', fontSize: 12, cursor: 'pointer' }}>{placeRename.busy ? 'Renaming…' : 'Rename place'}</button>
                              <button type="button" onClick={() => setPlaceRename(null)} style={{ minHeight: 32, padding: '0 10px', borderRadius: 8, border: 'none', background: 'transparent', color: 'var(--fg-muted)', fontSize: 12, cursor: 'pointer' }}>Cancel</button>
                              {placeRename.error && <div role="alert" style={{ flexBasis: '100%', fontSize: 11, color: 'var(--danger)' }}>{placeRename.error}</div>}
                            </form>
                          ) : (
                            <button type="button" onClick={() => { setPlaceRename({ value: slugPlace(scene.text)!, error: null, busy: false }); void loadPlaceNames?.().then(setKnownPlaces); }}
                              style={{ marginBottom: 10, padding: 0, border: 'none', background: 'transparent', color: 'var(--violet)', fontSize: 11, textDecoration: 'underline', cursor: 'pointer' }}>Rename place… <span className="sr-only">{slugPlace(scene.text)}</span></button>
                          ))}
                          <div style={{ display: 'flex', gap: 8, marginBottom: chars.length ? 10 : 0 }}>
                            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: readable(color), background: `${color}18`, padding: '2px 8px', borderRadius: 4 }}>{typeTag}</span>
                            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{wc}w · {estTime}</span>
                          </div>
                          {currentStory && (
                            <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)', marginBottom: chars.length ? 10 : 0, fontStyle: currentStory.guessed ? 'italic' : 'normal' }}>
                              {[currentStory.day != null ? `Day ${currentStory.day}` : '', currentStory.time ?? ''].filter(Boolean).join(' · ')}
                              {currentStory.shoot != null && <span style={{ fontStyle: 'normal', color: 'var(--fg-dim)' }}>{currentStory.day != null || currentStory.time ? ' · ' : ''}Shoot day {currentStory.shoot}</span>}
                            </div>
                          )}
                          {chars.length > 0 && (
                            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                              {chars.slice(0, 5).map(c => (
                                <span key={c} style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid rgba(var(--ink-rgb), 0.08)', padding: '2px 7px', borderRadius: 4 }}>{c}</span>
                              ))}
                              {chars.length > 5 && <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', padding: '2px 4px' }}>+{chars.length - 5} more</span>}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--fg-strong)', marginBottom: 12 }}>
                        <Wand2 size={14} /> Quick Insert
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        {['scene', 'action', 'character', 'dialogue', 'transition', 'note'].map(type => (
                          <button key={type} onClick={() => insertElement(type)} style={{ padding: '8px', background: 'rgba(var(--ink-rgb), 0.03)', border: '1px solid rgba(var(--ink-rgb), 0.05)', borderRadius: 8, color: 'var(--fg)', fontSize: 12, fontWeight: 500, textTransform: 'capitalize', cursor: 'pointer' }} onMouseEnter={e => e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.08)'} onMouseLeave={e => e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.03)'}>{type}</button>
                        ))}
                      </div>
                    </div>
                    {writingPanel}
                    <div style={{ height: 1, background: 'rgba(var(--ink-rgb), 0.05)' }} />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--fg-strong)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}><Settings size={14} /> View Options</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <ViewToggle label="Typewriter mode" hint="Keeps the line you are writing in the middle of the screen" on={typewriterMode} set={setTypewriterMode} />
                        <ViewToggle label="Dark page in Preview" hint="Only the Preview view; the app theme is in Settings" on={nightModePreview} set={setNightModePreview} />
                        <ViewToggle label="Scene Numbers" on={showSceneNumbers} set={setShowSceneNumbers} />
                        {sceneNumberPanel}
                        <ViewToggle label="DRAFT Watermark" on={showWatermark} set={setShowWatermark} />
                      </div>
                    </div>
                  </>
                )}

                {rightPanel === 'scene' && sceneMusic}
                {rightPanel === 'scene' && showBreakdown && breakdownPanel && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <SectionHeader icon={Tags} label="Breakdown" open={sceneBreakdownOpen} onToggle={() => setSceneBreakdownOpen(o => !o)} />
                    {sceneBreakdownOpen && breakdownPanel}
                  </div>
                )}
                {rightPanel === 'scene' && referencesPanel && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <SectionHeader icon={Images} label="References" open={sceneRefsOpen} onToggle={() => setSceneRefsOpen(o => !o)} />
                    {sceneRefsOpen && referencesPanel}
                  </div>
                )}
                {rightPanel === 'notes' && notesPanel}

                {rightPanel === 'script' && (
                  <>
                    {readingPanel}
                    {analyticsPanel && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <SectionHeader icon={BarChart3} label="Analytics" open={analyticsOpen} onToggle={() => setAnalyticsOpen(o => !o)} />
                        {analyticsOpen && analyticsPanel}
                      </div>
                    )}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <SectionHeader
                        icon={AlertCircle}
                        label="Validation"
                        count={lintIssues.length || null}
                        color={errorCount > 0 ? 'var(--danger)' : warnCount > 0 ? '#eab308' : 'var(--ok)'}
                        open={lintOpen}
                        onToggle={() => setLintOpen(o => !o)}
                      />
                      {lintOpen && (
                        <>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} role="group" aria-label="Validation severity filter">
                            {([['all', lintIssues.length], ['error', errorCount], ['warning', warnCount], ['info', lintIssues.filter(i => i.type === 'info').length]] as const).map(([f, n]) => (
                              <Button variant="ghost" size="sm" key={f} type="button" aria-pressed={lintFilter === f} onClick={() => setLintFilter(f)}
                                style={{ fontSize: 11, padding: '3px 9px', borderRadius: 9999, cursor: 'pointer', border: '1px solid var(--line)', background: lintFilter === f ? 'var(--accent-dim)' : 'transparent', color: lintFilter === f ? 'var(--fg)' : 'var(--fg-muted)', textTransform: 'var(--caps)', fontFamily: 'var(--mono)' }}>
                                {f === 'all' ? 'All' : `${f}s`} {n}
                              </Button>
                            ))}
                          </div>
                          {lintIssues.length === 0 ? (
                            <div style={{ fontSize: 12, color: 'var(--ok)', fontStyle: 'italic', textAlign: 'center', padding: 16 }}>✓ No issues found. Script formatting looks great!</div>
                          ) : (() => {
                            const shown = lintIssues.filter(i => lintFilter === 'all' || i.type === lintFilter);
                            const groups = new Map<string, typeof shown>();
                            for (const issue of shown) {
                              const key = issue.rule || issue.type;
                              groups.set(key, [...(groups.get(key) ?? []), issue]);
                            }
                            if (shown.length === 0) return <div style={{ fontSize: 12, color: 'var(--fg-muted)', padding: '0 4px' }}>None at this severity.</div>;
                            return [...groups.entries()].sort((a, b) => b[1].length - a[1].length).map(([rule, issues]) => {
                              const open = openLintGroups[rule] ?? groups.size <= 3;
                              const sev = issues[0].type;
                              const color = sev === 'error' ? 'var(--danger)' : sev === 'warning' ? 'var(--warn)' : 'var(--info)';
                              return (
                                <div key={rule} style={{ border: '1px solid rgba(var(--ink-rgb), 0.06)', borderRadius: 8, overflow: 'hidden' }}>
                                  <Button variant="ghost" size="sm" type="button" aria-expanded={open} onClick={() => setOpenLintGroups(g => ({ ...g, [rule]: !open }))}
                                    style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', padding: '8px 10px', background: 'rgba(var(--ink-rgb), 0.02)', border: 'none', cursor: 'pointer', color: 'var(--fg)', minWidth: 0, height: 'auto', minHeight: 0, justifyContent: 'flex-start' }}>
                                    {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                    <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rule}</span>
                                    <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--fg-muted)' }}>{issues.length}</span>
                                  </Button>
                                  {open && issues.map((issue, idx) => (
                                    <Button variant="ghost" size="sm" key={idx} type="button"
                                      onClick={() => { if (issue.line != null) onJumpToLine?.(Math.max(0, issue.line - 1)); }}
                                      aria-label={`Jump to line ${issue.line}: ${issue.message}`}
                                      style={{ display: 'block', width: '100%', textAlign: 'left', background: 'transparent', border: 'none', borderTop: '1px solid rgba(var(--ink-rgb), 0.04)', borderLeft: `2px solid ${color}`, padding: '8px 10px', cursor: issue.line != null ? 'pointer' : 'default', color: 'inherit', height: 'auto', minHeight: 0 }}>
                                      <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 2 }}>
                                        <span style={{ fontSize: 11, color, textTransform: 'var(--caps)', fontWeight: 700 }}>{issue.type}</span>
                                        <span style={{ fontSize: 11, color: 'var(--fg-muted)', fontFamily: 'var(--mono)' }}>L{issue.line} →</span>
                                      </span>
                                      <span style={{ display: 'block', fontSize: 12, color: 'var(--fg-muted)' }}>{issue.message}</span>
                                    </Button>
                                  ))}
                                </div>
                              );
                            });
                          })()}
                        </>
                      )}
                    </div>
                  </>
                )}

                {rightPanel === 'script' && (
                  <>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <SectionHeader
                        icon={History}
                        label="Revisions"
                        count={revisions.length || null}
                        open={revisionsOpen}
                        onToggle={() => setRevisionsOpen(o => !o)}
                        right={(
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', flexShrink: 0 }}>
                            {onCompare && (
                              <button onClick={(e) => { e.stopPropagation(); onCompare(); }} title="Compare two versions" style={{ fontSize: 11, background: 'transparent', border: '1px solid var(--line)', borderRadius: 4, padding: '4px 8px', color: 'var(--fg-muted)', cursor: 'pointer' }}>Compare</button>
                            )}
                            <button onClick={(e) => { e.stopPropagation(); handleLockRevision(); }} style={{ fontSize: 11, background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid var(--line)', borderRadius: 4, padding: '4px 8px', color: 'var(--fg-strong)', cursor: 'pointer' }}>Lock Current</button>
                          </div>
                        )}
                      />
                      {revisionsOpen && (
                        revisions.length === 0 ? (
                          <div style={{ fontSize: 12, color: 'var(--fg-muted)', fontStyle: 'italic', padding: '0 4px' }}>No revisions locked yet. Lock your first draft to start tracking changes.</div>
                        ) : (
                          revisions.map((rev) => {
                            const revColor = REVISION_COLORS[rev.colorIndex];
                            return (
                              <div key={rev.id} style={{ background: revColor.bg, border: `1px solid ${revColor.color}33`, borderRadius: 8, padding: 12 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                                  <span style={{ fontSize: 13, fontWeight: 700, color: revColor.color }}>{rev.label}</span>
                                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: revColor.color }} />
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--fg-muted)' }}>{new Date(rev.date).toLocaleString()}</div>
                                <div style={{ fontSize: 11, color: 'var(--fg-dim)', marginTop: 4 }}>{(() => { const words = rev.snapshot.split(/\s+/).filter(Boolean).length; const lines = rev.snapshot ? rev.snapshot.split('\n').length : 0; return words === 0 ? 'Empty revision — nothing in this snapshot' : `${lines} line${lines === 1 ? '' : 's'} · ${words.toLocaleString()} word${words === 1 ? '' : 's'}`; })()}</div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTop: `1px solid ${revColor.color}22` }}>
                                  {rev.snapshot.trim() === '' ? (
                                    <span style={{ fontSize: 11, color: 'var(--fg-dim)' }} title="Restoring an empty snapshot would wipe the script">Restore unavailable (empty)</span>
                                  ) : confirmRestore === rev.id ? (
                                    <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                                      <span style={{ fontSize: 11, color: 'var(--fg-muted)' }}>Replace the script with {rev.label}?</span>
                                      <Button variant="ghost" size="sm" onClick={() => { setConfirmRestore(null); setContent(rev.snapshot); toast(`Restored to ${rev.label} — undo brings the draft back`, 'success'); }}
                                        style={{ fontSize: 11, background: 'transparent', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontWeight: 700, padding: 0, height: 'auto', minHeight: 0 }}>Yes, restore</Button>
                                      <Button variant="ghost" size="sm" onClick={() => setConfirmRestore(null)}
                                        style={{ fontSize: 11, background: 'transparent', border: 'none', color: 'var(--fg-muted)', cursor: 'pointer', padding: 0, height: 'auto', minHeight: 0 }}>Cancel</Button>
                                    </span>
                                  ) : (
                                    <Button variant="ghost" size="sm" onClick={() => setConfirmRestore(rev.id)}
                                      style={{ fontSize: 11, background: 'transparent', border: 'none', color: revColor.color, cursor: 'pointer', fontWeight: 600, padding: 0, height: 'auto', minHeight: 0 }}>
                                      Restore…
                                    </Button>
                                  )}
                                  <button
                                    onClick={() => onViewRevision(rev.id)}
                                    style={{ fontSize: 11, background: 'transparent', border: 'none', color: 'var(--fg-muted)', cursor: 'pointer' }}
                                  >
                                    View
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )
                      )}
                    </div>

                    {branchesPanel}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <SectionHeader
                        icon={Bookmark}
                        label="The Stash"
                        count={stash.rows.length || null}
                        open={stashOpen}
                        onToggle={() => setStashOpen(o => !o)}
                        right={(
                          <button onClick={(e) => {
                            e.stopPropagation();
                            const sel = textareaRef.current?.value.substring(textareaRef.current.selectionStart, textareaRef.current.selectionEnd);
                            if (!sel?.trim()) { toast('Select text to stash', 'error'); return; }
                            if (!currentScript?.id) { toast('Open a script first', 'error'); return; }
                            addToStash(currentScript.id, sel)
                              .then((row) => { stash.upsertLocal(row); toast('Added to stash', 'success'); })
                              .catch((err: Error) => toast(err.message || 'Could not stash that', 'error'));
                          }} style={{ fontSize: 11, background: 'rgba(var(--ink-rgb), 0.05)', border: 'none', padding: '4px 8px', borderRadius: 4, color: 'var(--fg-strong)', cursor: 'pointer' }}>+ Add Selected</button>
                        )}
                      />
                      {stashOpen && (
                        <>
                          <div style={{ fontSize: 11, color: 'var(--fg-muted)', lineHeight: 1.4, padding: '0 4px' }}>Save snippets, alt dialogue, or cut scenes here for later use. Give one a trigger, then type ;trigger and Tab in the script to put it there.</div>
                          {stash.status === 'error' ? (
                            <div style={{ fontSize: 12, color: 'var(--danger)', textAlign: 'center', padding: 12 }}>{stash.error || 'Could not load the stash'}</div>
                          ) : stash.rows.length === 0 ? (
                            <div style={{ fontSize: 12, color: 'var(--fg-dim)', fontStyle: 'italic', textAlign: 'center', padding: 20 }}>Stash is empty.<br/><br/>Select text in the editor and click &quot;+ Add Selected&quot; to save it here.</div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                              {stash.rows.map(item => (
                                <div key={item.id} style={{ background: 'rgba(var(--ink-rgb), 0.02)', border: '1px solid rgba(var(--ink-rgb), 0.05)', borderRadius: 8, padding: '10px' }}>
                                  <FadeClamp style={{ fontSize: 12, color: 'var(--fg-muted)', fontFamily: 'var(--mono)', whiteSpace: 'pre-wrap', maxHeight: 80, overflow: 'hidden' }}>{item.text}</FadeClamp>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(var(--ink-rgb), 0.05)' }}>
                                    <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                                      <span style={{ fontSize: 11, color: 'var(--fg-muted)' }}>{new Date(item.created_at).toLocaleDateString()}</span>
                                      <StashTrigger item={item} onSaved={stash.upsertLocal} toast={toast} />
                                    </span>
                                    <div style={{ display: 'flex', gap: 8 }}>
                                      <button onClick={() => {
                                        if (textareaRef.current) {
                                          const val = textareaRef.current.value;
                                          const start = textareaRef.current.selectionStart;
                                          const end = textareaRef.current.selectionEnd;
                                          setContent(val.substring(0, start) + item.text + val.substring(end));
                                          toast('Inserted from stash', 'success');
                                        }
                                      }} style={{ fontSize: 11, background: 'transparent', border: 'none', color: 'var(--accent)', cursor: 'pointer', padding: 0 }}>Insert</button>
                                      <button onClick={() => { stash.removeLocal(item.id); undoableDelete({ label: 'Deleted a snippet from the stash', sources: [{ table: 'script_stash', column: 'id', value: item.id }], remove: () => removeFromStash(item.id), after: () => stash.upsertLocal(item), redoAfter: () => stash.removeLocal(item.id) }).catch((err: Error) => { stash.upsertLocal(item); toast(err.message || 'Could not delete', 'error'); }); }} style={{ fontSize: 11, background: 'transparent', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: 0 }}>Delete</button>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </>
                )}

                {rightPanel === 'audio' && soundPanel}
              </div>
    </>
  );
}
