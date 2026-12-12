'use client';

import React from 'react';
import { TimingPanel } from './TimingPanel';
import { formatRuntime, type CharacterTiming, type ScriptTiming } from '@/lib/scriptos/timing';
import type { ScriptLine } from '@/lib/scriptos/types';
import type { CharacterStats } from '@/lib/scriptos/characters';
import type { LintIssue } from '@/lib/scriptos/validator';
import { ScriptKnowledgePanel } from './ScriptKnowledgePanel';
import type { ScriptKnowledge } from '@/lib/scriptos/knowledge';
import type { SuiteUse } from '@/lib/scriptos/suite-priors';
import type { ReadingCorrection } from '@/lib/studio';
import { CARD_COLORS, getSceneType, sceneTypeColor } from '@/lib/scriptos/sceneVisuals';
import { Button } from '@/components/ui/Button';

/**
 * The script's analytics, in the editor's right rail (Script section): the
 * numbers, runtime, scene timeline, who is in which scene, dialogue against
 * action, the scene table and the script's health. It was the centre
 * "Stats" view; it lives beside the script so it can be read while writing.
 */
export function ScriptAnalytics({
  currentScriptTitle, wordCount, pageEst, scenesList, uniqueLocations, chars,
  charStats, dialogueRatio, sceneWordCounts, actStructure, sceneCharMap,
  currentSceneIdx, lintIssues, timing, characterTiming, onJumpToScene, onReadFromScene, targetMinutes, briefHref, knowledge, previousDraft,
  suite, projectId, onCorrected, format, onRenameCharacter,
}: {
  onRenameCharacter?: (from: string, to: string) => Promise<string | null>;
  /** What the rest of the suite added to the reading (suiteUse). */
  suite?: SuiteUse;
  /** The project, so a person can settle a name from the panel. */
  projectId?: string | null;
  onCorrected?: (row: ReadingCorrection) => void;
  /** The script's own format (scripts.format). */
  format?: string | null;
  /** What the reader has learned about the script: languages, years, layers, places. */
  knowledge?: ScriptKnowledge;
  /** How much of the reading came from the previous draft (previousDraftUse). */
  previousDraft?: { same: number; differs: number };
  timing: ScriptTiming;
  targetMinutes?: number | null;
  briefHref?: string;
  characterTiming: CharacterTiming[];
  onJumpToScene: (sceneIdx: number) => void;
  onReadFromScene: (sceneIdx: number) => void;
  currentScriptTitle?: string;
  wordCount: number;
  pageEst: number;
  scenesList: ScriptLine[];
  uniqueLocations: [string, number][];
  chars: string[];
  charStats: CharacterStats[];
  dialogueRatio: number;
  sceneWordCounts: number[];
  actStructure: { act1End: number; act2End: number; act2Start: number; act3Start: number };
  sceneCharMap: Record<number, string[]>;
  currentSceneIdx: number;
  lintIssues: LintIssue[];
}) {
  return (
    <div data-testid="script-analytics" style={{ width: '100%', minWidth: 0 }}>
      {currentScriptTitle && <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', marginBottom: 16, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{currentScriptTitle}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginBottom: 28 }}>
        {[
          { label: 'Words',   value: wordCount.toLocaleString(), color: 'var(--violet)', sub: `${pageEst} pages` },
          { label: 'Runtime', value: formatRuntime(timing.runtime), color: 'var(--ok)', sub: timing.readScenes ? `${timing.readScenes} scenes timed` : 'a minute a page' },
          { label: 'Scenes',  value: `${scenesList.length}`, color: 'var(--accent)', sub: `${uniqueLocations.length} locations` },
          { label: 'Cast',    value: `${chars.length}`, color: 'var(--warn)', sub: `${charStats[0]?.name ?? '—'} leads` },
        ].map(s => (
          <div key={s.label} style={{ background: 'var(--bg-3)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px', transition: 'border-color 0.3s' }}
            onMouseEnter={e => e.currentTarget.style.borderColor = s.color + '40'}
            onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
          >
            <div style={{ fontFamily: 'var(--mono)', fontSize: 22, fontWeight: 700, color: s.color, lineHeight: 1, marginBottom: 6 }}>{s.value}</div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', marginBottom: 3 }}>{s.label}</div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)'}}>{s.sub}</div>
          </div>
        ))}
      </div>

      {knowledge && <ScriptKnowledgePanel knowledge={knowledge} previousDraft={previousDraft} suite={suite} projectId={projectId} onCorrected={onCorrected} format={format} />}

      <TimingPanel timing={timing} characters={characterTiming} currentSceneIdx={currentSceneIdx} onJump={onJumpToScene} onRead={onReadFromScene} targetMinutes={targetMinutes} briefHref={briefHref} charStats={charStats} onRenameCharacter={onRenameCharacter} />

      {scenesList.length > 0 && (() => {
        const totalWc = sceneWordCounts.reduce((a, b) => a + b, 0) || 1;
        const { act1End, act2End } = actStructure;
        return (
          <div style={{ marginBottom: 28 }}>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', marginBottom: 14 }}>Scene Timeline</div>

            <div style={{ display: 'flex', gap: 16, marginBottom: 10 }}>
              {[
                { label: 'INT/Day', heading: 'INT. X - DAY' }, { label: 'INT/Night', heading: 'INT. X - NIGHT' },
                { label: 'EXT/Day', heading: 'EXT. X - DAY' }, { label: 'EXT/Night', heading: 'EXT. X - NIGHT' },
              ].map(({ label, heading }) => { const color = sceneTypeColor({ text: heading } as ScriptLine); return (
                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 8, height: 8, borderRadius: 4, background: color, flexShrink: 0 }} />
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)' }}>{label}</span>
                </div>
              ); })}
            </div>

            <div style={{ display: 'flex', height: 32, borderRadius: 8, overflow: 'hidden', gap: 1, background: 'var(--bg-3)', padding: 4 }}>
              {scenesList.map((scene, i) => {
                const wc = sceneWordCounts[i] || 0;
                const w = Math.max(4, (wc / totalWc) * 100);
                const color = sceneTypeColor(scene);
                const sceneChars = sceneCharMap[i] || [];
                return (
                  <Button
                    variant="ghost"
                    size="sm"
                    key={scene.id}
                    aria-label={`Jump to scene ${i + 1}: ${scene.text}`}
                    onClick={() => onJumpToScene(i)}
                    title={`Scene ${i + 1}: ${scene.text} · ${wc}w · ${sceneChars.join(', ')}`}
                    style={{
                      flex: `0 0 ${w}%`, background: color, padding: 0, height: 'auto', minHeight: 0,
                      borderRadius: 4, cursor: 'pointer', opacity: 0.85,
                      minWidth: 4, position: 'relative',
                      transition: 'opacity 0.15s, transform 0.15s',
                      border: i === currentSceneIdx ? '1px solid rgba(var(--ink-rgb), 0.6)' : 'none',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = 'scaleY(1.15)'; }}
                    onMouseLeave={e => { e.currentTarget.style.opacity = '0.85'; e.currentTarget.style.transform = ''; }}
                  />
                );
              })}
            </div>

            {scenesList.length > 2 && (() => {
              const act1Pct = sceneWordCounts.slice(0, act1End).reduce((a, b) => a + b, 0) / totalWc * 100;
              const act2Pct = sceneWordCounts.slice(0, act2End).reduce((a, b) => a + b, 0) / totalWc * 100;
              return (
                <div style={{ position: 'relative', height: 20, marginTop: 2 }}>
                  {[
                    { pct: 0,       label: 'ACT I' },
                    { pct: act1Pct, label: 'ACT II' },
                    { pct: act2Pct, label: 'ACT III' },
                  ].map(({ pct, label }) => (
                    <div key={label} style={{ position: 'absolute', left: `${pct}%`, transform: pct > 0 ? 'translateX(-50%)' : '', top: 2 }}>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', whiteSpace: 'nowrap' }}>{label}</span>
                    </div>
                  ))}
                </div>
              );
            })()}

            <div style={{ display: 'flex', marginTop: 2 }}>
              {scenesList.map((scene, i) => {
                const wc = sceneWordCounts[i] || 0;
                const w = Math.max(4, (wc / totalWc) * 100);
                return (
                  <div key={scene.id} style={{ flex: `0 0 ${w}%`, minWidth: 4, display: 'flex', justifyContent: 'center' }}>
                    {w > 3 && (
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)'}}>{i + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {charStats.length > 0 && scenesList.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', marginBottom: 14 }}>Character Presence</div>
          <div role="region" aria-label="Character presence by scene" tabIndex={0} style={{ overflowX: 'auto' }}>
            <div style={{ minWidth: Math.max(400, scenesList.length * 22) }}>
              {charStats.slice(0, 8).map((cs, ci) => {
                const charColor = CARD_COLORS[ci % CARD_COLORS.length];
                return (
                  <div key={cs.name} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                    <div style={{ width: 76, textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 700, color: charColor, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexShrink: 0 }}>
                      {cs.name}
                    </div>
                    <div style={{ display: 'flex', gap: 2, flex: 1 }}>
                      {scenesList.map((scene, si) => {
                        const appearsHere = (sceneCharMap[si] || []).includes(cs.name);
                        const cellStyle: React.CSSProperties = {
                          flex: 1, height: 14, borderRadius: 4, minWidth: 8, padding: 0, border: 'none',
                          background: appearsHere ? charColor : 'rgba(var(--ink-rgb), 0.04)',
                          opacity: appearsHere ? 0.85 : 1,
                          transition: 'opacity 0.15s',
                        };
                        // A lit cell is a verb: jump to that scene (S5 language). An unlit cell is just absence.
                        return appearsHere ? (
                          <Button
                            variant="ghost" size="sm"
                            key={si} type="button"
                            aria-label={`Jump to scene ${si + 1}: ${cs.name} appears`}
                            title={`${cs.name} in Scene ${si + 1}`}
                            onClick={() => onJumpToScene(si)}
                            style={{ ...cellStyle, cursor: 'pointer' }}
                            onMouseEnter={e => { e.currentTarget.style.opacity = '1'; }}
                            onMouseLeave={e => { e.currentTarget.style.opacity = '0.85'; }}
                          />
                        ) : (
                          <div key={si} title={`Not in Scene ${si + 1}`} style={cellStyle} />
                        );
                      })}
                    </div>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', flexShrink: 0, width: 30, textAlign: 'right' }}>
                      {cs.scenesIn.length}sc
                    </div>
                  </div>
                );
              })}
              <div style={{ display: 'flex', gap: 2, marginLeft: 84 }}>
                {scenesList.map((_, si) => (
                  <div key={si} style={{ flex: 1, minWidth: 8 }}>
                    {(si + 1) % Math.max(1, Math.floor(scenesList.length / 8)) === 0 && (
                      <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', textAlign: 'center' }}>{si + 1}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div style={{ marginBottom: 28 }}>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', marginBottom: 14 }}>Dialogue vs Action</div>
        <div style={{ display: 'flex', gap: 1, borderRadius: 8, overflow: 'hidden', height: 20 }}>
          <div style={{ width: `${dialogueRatio}%`, background: 'var(--violet)', transition: 'width 0.5s', minWidth: dialogueRatio > 0 ? 2 : 0 }} />
          <div style={{ flex: 1, background: 'var(--accent)' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 5 }}>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--violet)' }}>{dialogueRatio}% Dialogue</span>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--accent)' }}>{100 - dialogueRatio}% Action</span>
        </div>
      </div>

      {scenesList.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', marginBottom: 14 }}>Scene Breakdown</div>
          <div role="region" aria-label="Scene breakdown" tabIndex={0} style={{ background: 'var(--bg-3)', border: '1px solid var(--border)', borderRadius: 14, overflowX: 'auto' }}><div style={{ minWidth: 300 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '28px 1fr 52px 52px 60px 52px', gap: 0, padding: '8px 14px', borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)' }}>
              {['#', 'Scene', 'Type', 'Cast', 'Words', 'Time'].map(h => (
                <div key={h} style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)' }}>{h}</div>
              ))}
            </div>
            {scenesList.map((scene, i) => {
              const { isInt, isExt, isDay, isNight } = getSceneType(scene);
              const color = sceneTypeColor(scene);
              const wc = sceneWordCounts[i] || 0;
              const sceneCast = sceneCharMap[i] || [];
              // The one time estimate: the timing module's per-scene runtime,
              // the same number the Runtime table above shows — not a second
              // words÷185 guess that disagrees with it.
              const timeStr = formatRuntime(timing.scenes[i]?.runtime ?? 0);
              const isActive = i === currentSceneIdx;
              return (
                <Button
                  variant="ghost"
                  size="sm"
                  key={scene.id}
                  aria-label={`Jump to scene ${i + 1}: ${scene.text}`}
                  onClick={() => onJumpToScene(i)}
                  style={{
                    display: 'grid', gridTemplateColumns: '28px 1fr 52px 52px 60px 52px',
                    gap: 0, padding: '9px 14px', width: '100%', height: 'auto', minHeight: 0, textAlign: 'left', cursor: 'pointer', borderRadius: 0,
                    borderTop: 'none', borderRight: 'none',
                    background: isActive ? `${color}0d` : 'transparent',
                    borderLeft: isActive ? `2px solid ${color}` : '2px solid transparent',
                    borderBottom: '1px solid rgba(var(--ink-rgb), 0.04)',
                    transition: 'background 0.2s',
                  }}
                  onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.02)'; }}
                  onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
                >
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{i + 1}</div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: 8, textTransform: 'var(--caps)' }}>
                    {scene.text.replace(/^(INT\.|EXT\.|INT\/EXT\.)\s*/i, '')}
                  </div>
                  <div>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color, background: `${color}18`, padding: '1px 5px', borderRadius: 4 }}>
                      {isInt?'INT':isExt?'EXT':'?'}/{isDay?'D':isNight?'N':'?'}
                    </span>
                  </div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{sceneCast.length}</div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)' }}>{wc.toLocaleString()}</div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{timeStr}</div>
                </Button>
              );
            })}
          </div></div>
        </div>
      )}

      <div style={{ background: 'var(--bg-3)', border: '1px solid var(--border)', borderRadius: 14, padding: '14px' }}>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', marginBottom: 12 }}>Script Health</div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          {[
            { count: lintIssues.filter(i => i.type === 'error').length,   label: 'Errors',   color: 'var(--danger)' },
            { count: lintIssues.filter(i => i.type === 'warning').length, label: 'Warnings', color: 'var(--warn)' },
            { count: lintIssues.filter(i => i.type === 'info').length,    label: 'Notes',    color: 'var(--violet)' },
          ].map(({ count, label, color }) => (
            <div key={label} style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 22, fontWeight: 700, color: count === 0 && label === 'Errors' ? 'var(--ok)' : color, lineHeight: 1 }}>{count}</span>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
