'use client';

import React, { useMemo } from 'react';
import { TimingPanel, binCount } from './TimingPanel';
import { formatRuntime, type CharacterTiming, type ScriptTiming } from '@/lib/scriptos/timing';
import type { ScriptLine } from '@/lib/scriptos/types';
import type { CharacterStats } from '@/lib/scriptos/characters';
import { ScriptKnowledgePanel } from './ScriptKnowledgePanel';
import type { ScriptKnowledge } from '@/lib/scriptos/knowledge';
import type { SuiteUse } from '@/lib/scriptos/suite-priors';
import type { ReadingCorrection } from '@/lib/studio';
import { CARD_COLORS, sceneTypeColor } from '@/lib/scriptos/sceneVisuals';
import { nameKey } from '@/lib/scriptos/character-checks';
import { Button } from '@/components/ui/Button';

/**
 * The script's analytics in the right rail. Honest at rail width (Dec 12):
 * the timeline and presence fit the whole script into the panel (binned /
 * heat-strip) instead of clipping 159 of 184 scenes; one scene table (in
 * TimingPanel); no Script Health duplicate of Validation, no stat tiles
 * repeating the status bar — one summary line.
 */
export function ScriptAnalytics({
  wordCount, pageEst, scenesList, uniqueLocations, chars,
  charStats, dialogueRatio, sceneWordCounts, actStructure, sceneCharMap,
  currentSceneIdx, timing, characterTiming, onJumpToScene, onReadFromScene, targetMinutes, briefHref, knowledge, previousDraft,
  suite, projectId, onCorrected, format, onRenameCharacter, sceneLabels,
}: {
  /** What each scene is called (its locked number, else its place); a panel says "scene 12A", not its position. */
  sceneLabels?: string[];
  onRenameCharacter?: (from: string, to: string) => Promise<string | null>;
  suite?: SuiteUse;
  projectId?: string | null;
  onCorrected?: (row: ReadingCorrection) => void;
  format?: string | null;
  knowledge?: ScriptKnowledge;
  previousDraft?: { same: number; differs: number };
  timing: ScriptTiming;
  targetMinutes?: number | null;
  briefHref?: string;
  characterTiming: CharacterTiming[];
  onJumpToScene: (sceneIdx: number) => void;
  onReadFromScene: (sceneIdx: number) => void;
  /** Kept for callers; the title lives in the header identity block, not repeated here. */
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
  /** Validation owns lint counts now; accepted so older callers keep compiling. */
  lintIssues?: unknown;
}) {
  const lab = (i: number) => sceneLabels?.[i] ?? String(i + 1);
  const presence = useMemo(() => {
    const byScene = scenesList.map((_, i) => new Set((sceneCharMap[i] || []).map(nameKey)));
    return charStats.slice(0, 8).map((cs) => ({
      cs,
      cells: byScene.map((set) => set.has(nameKey(cs.name))),
    }));
  }, [charStats, sceneCharMap, scenesList]);

  const timelineBins = useMemo(() => {
    const n = scenesList.length;
    const count = n === 0 ? 0 : binCount(n);
    return Array.from({ length: count }, (_, b) => {
      const from = Math.floor((b * n) / count);
      const to = Math.max(from + 1, Math.floor(((b + 1) * n) / count));
      // Dominant type colour in the bin; the title names the range honestly.
      const tally = new Map<string, number>();
      for (let i = from; i < to; i++) {
        const c = sceneTypeColor(scenesList[i]);
        tally.set(c, (tally.get(c) ?? 0) + (sceneWordCounts[i] || 1));
      }
      const color = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'var(--fg-dim)';
      return { from, to, color, current: currentSceneIdx >= from && currentSceneIdx < to };
    });
  }, [scenesList, sceneWordCounts, currentSceneIdx]);

  return (
    <div data-testid="script-analytics" style={{ width: '100%', minWidth: 0 }}>
      <p style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)', lineHeight: 1.7, margin: '0 0 20px' }}>
        {wordCount.toLocaleString()} words · {pageEst} pages · {formatRuntime(timing.runtime)} ·{' '}
        {scenesList.length} scenes · {uniqueLocations.length} locations · {chars.length} cast
        {charStats[0] ? <> · {charStats[0].name} leads</> : null} · {dialogueRatio}% dialogue / {100 - dialogueRatio}% action
      </p>

      {knowledge && <ScriptKnowledgePanel knowledge={knowledge} previousDraft={previousDraft} suite={suite} projectId={projectId} onCorrected={onCorrected} format={format} />}

      <TimingPanel timing={timing} characters={characterTiming} currentSceneIdx={currentSceneIdx} onJump={onJumpToScene} onRead={onReadFromScene} targetMinutes={targetMinutes} briefHref={briefHref} charStats={charStats} onRenameCharacter={onRenameCharacter} scenesList={scenesList} sceneWordCounts={sceneWordCounts} sceneCharMap={sceneCharMap} sceneLabels={sceneLabels} />

      {scenesList.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', marginBottom: 12 }}>Scene Timeline</div>
          <div style={{ display: 'flex', gap: '4px 12px', flexWrap: 'wrap', marginBottom: 10 }}>
            {[
              { label: 'INT/Day', heading: 'INT. X - DAY' }, { label: 'INT/Night', heading: 'INT. X - NIGHT' },
              { label: 'EXT/Day', heading: 'EXT. X - DAY' }, { label: 'EXT/Night', heading: 'EXT. X - NIGHT' },
            ].map(({ label, heading }) => (
              <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: 4, background: sceneTypeColor({ text: heading } as ScriptLine), flexShrink: 0 }} />
                <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{label}</span>
              </span>
            ))}
          </div>

          <div role="group" aria-label={`Scene timeline: all ${scenesList.length} scenes`} style={{ display: 'flex', height: 32, borderRadius: 8, overflow: 'hidden', gap: 2, background: 'var(--bg-3)', padding: 4 }}>
            {timelineBins.map((bin) => (
              <Button
                variant="ghost" size="sm" key={bin.from} type="button"
                aria-label={bin.to - bin.from > 1 ? `Jump to scene ${lab(bin.from)} (scenes ${lab(bin.from)}–${lab(bin.to - 1)})` : `Jump to scene ${lab(bin.from)}: ${scenesList[bin.from]?.text ?? ''}`}
                onClick={() => onJumpToScene(bin.from)}
                title={bin.to - bin.from > 1 ? `Scenes ${lab(bin.from)}–${lab(bin.to - 1)}` : `Scene ${lab(bin.from)}: ${scenesList[bin.from]?.text ?? ''}`}
                style={{
                  flex: '1 1 0', minWidth: 0, background: bin.color, padding: 0, height: 'auto', minHeight: 0,
                  borderRadius: 4, cursor: 'pointer', opacity: 0.85,
                  border: bin.current ? '1px solid rgba(var(--ink-rgb), 0.6)' : 'none',
                }}
              />
            ))}
          </div>

          {scenesList.length > 2 && (
            <div style={{ position: 'relative', height: 20, marginTop: 2 }} aria-hidden>
              {[
                { pct: 0, label: '≈ ACT I' },
                { pct: (actStructure.act1End / scenesList.length) * 100, label: '≈ ACT II' },
                { pct: (actStructure.act2End / scenesList.length) * 100, label: '≈ ACT III' },
              ].map(({ pct, label }) => (
                <span key={label} style={{ position: 'absolute', left: `${Math.min(92, pct)}%`, transform: pct > 0 ? 'translateX(-50%)' : undefined, top: 2, fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', whiteSpace: 'nowrap' }}>{label}</span>
              ))}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>
            <span>Scene 1</span>
            {scenesList.length > 2 && <span>{Math.round(scenesList.length / 2)}</span>}
            <span>Scene {scenesList.length}</span>
          </div>
          <p style={{ fontSize: 11, color: 'var(--fg-dim)', margin: '6px 0 0' }}>
            Every scene is in the bar{timelineBins.length < scenesList.length ? ` (each segment ≈ ${Math.ceil(scenesList.length / timelineBins.length)} scenes, coloured by the dominant type)` : ''}; act marks are by length, an estimate.
          </p>
        </div>
      )}

      {charStats.length > 0 && scenesList.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', marginBottom: 12 }}>Character Presence</div>
          <div role="region" aria-label="Character presence by scene">
            {presence.map(({ cs, cells }, ci) => {
              const charColor = CARD_COLORS[ci % CARD_COLORS.length];
              return (
                <div key={cs.name} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, minWidth: 0 }}>
                  <div title={cs.name} style={{ width: 76, textAlign: 'right', fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 700, color: charColor, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexShrink: 0 }}>
                    {cs.name}
                  </div>
                  <div style={{ display: 'flex', gap: 2, flex: 1, minWidth: 0 }}>
                    {cells.map((appearsHere, si) => {
                      const cellStyle: React.CSSProperties = {
                        flex: '1 1 0', minWidth: 0, height: 14, borderRadius: 4, padding: 0, border: 'none',
                        background: appearsHere ? charColor : 'rgba(var(--ink-rgb), 0.04)',
                        opacity: appearsHere ? 0.85 : 1,
                      };
                      return appearsHere ? (
                        <Button
                          variant="ghost" size="sm" key={si} type="button"
                          aria-label={`Jump to scene ${si + 1}: ${cs.name} appears`}
                          title={`${cs.name} in Scene ${lab(si)}`}
                          onClick={() => onJumpToScene(si)}
                          style={{ ...cellStyle, cursor: 'pointer', minHeight: 0 }}
                        />
                      ) : (
                        <div key={si} title={`Not in Scene ${lab(si)}`} style={cellStyle} />
                      );
                    })}
                  </div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', flexShrink: 0, width: 36, textAlign: 'right' }}>
                    {cs.scenesIn.length}sc
                  </div>
                </div>
              );
            })}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginLeft: 48, marginRight: 40, fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>
              <span>1</span>
              {scenesList.length > 4 && <span>{Math.round(scenesList.length / 2)}</span>}
              <span>{scenesList.length}</span>
            </div>
          </div>
          <p style={{ fontSize: 11, color: 'var(--fg-dim)', margin: '6px 0 0' }}>All {scenesList.length} scenes across the strip; widen the panel for bigger cells. A lit cell jumps to that scene.</p>
        </div>
      )}
    </div>
  );
}
