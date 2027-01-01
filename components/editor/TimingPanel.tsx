'use client';

import React, { useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import { formatEighths, formatRuntime, type CharacterTiming, type ScriptTiming } from '@/lib/scriptos/timing';
import type { CharacterStats } from '@/lib/scriptos/characters';
import type { ScriptLine } from '@/lib/scriptos/types';
import { sceneLocation, sceneTypeLabel, sceneTypes } from '@/lib/scriptos/sceneVisuals';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

const head: React.CSSProperties = { fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-muted)', margin: '0 0 12px', fontWeight: 400 };
const cell: React.CSSProperties = { padding: '6px 6px', borderBottom: '1px solid rgba(var(--fg-rgb), 0.06)', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg)', textAlign: 'right', whiteSpace: 'nowrap' };
const th: React.CSSProperties = { ...cell, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-muted)', fontWeight: 400 };

/** Scenes per waveform/timeline bar so 184 scenes fit the rail instead of running off it. */
export function binCount(sceneCount: number, maxBars = 72): number {
  return Math.max(1, Math.min(maxBars, sceneCount));
}

/**
 * Runtime from the script's printed length (lib/scriptos/timing), calibrated
 * by what the table read measured; the ONE scene table (timing + breakdown
 * merged, Dec 12 — two 184-row tables of the same scenes helped nobody);
 * and who speaks how much. Every row fits the rail: no column lives
 * off-screen behind a sideways scroll.
 */
export function TimingPanel({ timing, characters, currentSceneIdx, onJump, onRead, targetMinutes, briefHref, charStats, onRenameCharacter, scenesList = [], sceneWordCounts = [], sceneCharMap = {}, sceneLabels }: {
  charStats?: CharacterStats[];
  sceneLabels?: string[];
  onRenameCharacter?: (from: string, to: string) => Promise<string | null>;
  timing: ScriptTiming;
  targetMinutes?: number | null;
  briefHref?: string;
  characters: CharacterTiming[];
  currentSceneIdx: number;
  onJump: (sceneIdx: number) => void;
  onRead: (sceneIdx: number) => void;
  /** For the merged scene table: headings, words and speakers per scene. */
  scenesList?: ScriptLine[];
  sceneWordCounts?: number[];
  sceneCharMap?: Record<number, string[]>;
}) {
  const [openChar, setOpenChar] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ name: string; value: string; error: string | null; busy: boolean } | null>(null);
  const [sort, setSort] = useState<'order' | 'longest'>('order');
  const [filter, setFilter] = useState<'all' | 'int' | 'ext' | 'day' | 'night'>('all');
  const max = Math.max(1, ...timing.scenes.map((s) => s.runtime));
  const drift = timing.readScenes ? Math.round((timing.calibration - 1) * 100) : 0;
  const types = useMemo(() => sceneTypes(scenesList), [scenesList]);

  const rows = useMemo(() => {
    const all = timing.scenes.map((s) => ({ s, type: types[s.index] }));
    const kept = all.filter(({ type }) => filter === 'all' || !type
      || (filter === 'int' && type.isInt) || (filter === 'ext' && type.isExt)
      || (filter === 'day' && type.isDay) || (filter === 'night' && type.isNight));
    return sort === 'longest' ? [...kept].sort((a, b) => b.s.runtime - a.s.runtime) : kept;
  }, [timing.scenes, types, filter, sort]);

  // Waveform bins: each bar is a run of scenes, height = their longest scene,
  // so the whole script is in the picture at any rail width.
  const bins = useMemo(() => {
    const n = timing.scenes.length;
    const count = n === 0 ? 0 : binCount(n);
    return Array.from({ length: count }, (_, b) => {
      const from = Math.floor((b * n) / count);
      const to = Math.max(from + 1, Math.floor(((b + 1) * n) / count));
      const slice = timing.scenes.slice(from, to);
      return {
        from, to,
        runtime: Math.max(...slice.map((s) => s.runtime)),
        read: slice.some((s) => s.read),
        share: slice.reduce((a, s) => a + s.dialogueShare, 0) / slice.length,
        current: currentSceneIdx >= from && currentSceneIdx < to,
      };
    });
  }, [timing.scenes, currentSceneIdx]);

  return (
    <section aria-labelledby="timing-title" style={{ marginBottom: 40, minWidth: 0 }}>
      <h2 id="timing-title" style={head}>Runtime</h2>
      <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--fg-muted)', lineHeight: 1.6 }}>
        <strong style={{ color: 'var(--fg)' }}>{formatRuntime(timing.runtime)}</strong> from {timing.pages.toFixed(1)} printed pages
        {timing.readScenes
          ? <> · {timing.readScenes} scene{timing.readScenes === 1 ? '' : 's'} timed at a table read, reading {Math.abs(drift)}% {drift >= 0 ? 'longer' : 'shorter'} than a minute a page — the rest are scaled to match.</>
          : <> at about a minute a page. Run a table read to time scenes for real.</>}
      </p>
      {targetMinutes ? (() => {
        const ratio = timing.runtime / (targetMinutes * 60);
        const off = Math.round(Math.abs(ratio - 1) * 100);
        const color = ratio > 1.15 || ratio < 0.85 ? 'var(--warn)' : 'var(--ok)';
        return (
          <p style={{ margin: '-6px 0 12px', fontSize: 12, color: 'var(--fg-muted)' }}>
            <span style={{ color }}>●</span> <strong style={{ color: 'var(--fg)' }}>{Math.round(timing.runtime / 60)} min of the brief&rsquo;s {targetMinutes} min</strong>
            {off < 3 ? ' — right on it.' : ` — ${off}% ${ratio > 1 ? 'over' : 'under'}.`}
            {briefHref && <> <a href={briefHref} style={{ color: 'var(--fg-muted)' }}>Change it</a></>}
          </p>
        );
      })() : briefHref ? (
        <p style={{ margin: '-6px 0 12px', fontSize: 12, color: 'var(--fg-muted)' }}>
          <a href={briefHref} style={{ color: 'var(--fg-muted)' }}>Set a target length in the project brief</a> to measure the script against it.
        </p>
      ) : null}

      {timing.scenes.length > 0 && (
        <>
          <div role="group" aria-label={`Scene lengths: ${timing.scenes.length} scenes, longest ${formatRuntime(max)}. Each bar is ${bins.length === timing.scenes.length ? 'one scene' : `about ${Math.ceil(timing.scenes.length / bins.length)} scenes`}; press a bar to jump there.`}
            style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 56, padding: 4, borderRadius: 8, background: 'rgba(var(--fg-rgb), 0.03)' }}>
            {bins.map((bin) => (
              <Button variant="ghost" size="sm" key={bin.from} type="button" onClick={() => onJump(bin.from)}
                aria-label={bin.to - bin.from > 1 ? `Jump to scene ${bin.from + 1} (scenes ${bin.from + 1}–${bin.to})` : `Jump to scene ${bin.from + 1}`}
                title={`Scene${bin.to - bin.from > 1 ? `s ${bin.from + 1}–${bin.to}` : ` ${bin.from + 1}`} · longest ${formatRuntime(bin.runtime)}${bin.read ? ' (read)' : ''}`}
                style={{
                  flex: '1 1 0', minWidth: 0, padding: 0, border: 'none', borderRadius: 4, cursor: 'pointer',
                  height: `${Math.max(12, (bin.runtime / max) * 100)}%`,
                  background: bin.read ? 'var(--ok)' : `rgba(var(--accent-rgb), ${0.35 + 0.5 * bin.share})`,
                  outline: bin.current ? '1px solid rgba(var(--ink-rgb), 0.7)' : undefined, minHeight: 0,
                }} />
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', margin: '4px 0 12px' }}>
            <span>Scene 1</span>
            <span>green = timed at a read · brighter = more dialogue</span>
            <span>Scene {timing.scenes.length}</span>
          </div>
        </>
      )}

      {timing.scenes.length > 0 && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            <h2 style={{ ...head, margin: 0 }}>Scenes</h2>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }} role="group" aria-label="Scene table filter and sort">
              {(['all', 'int', 'ext', 'day', 'night'] as const).map((f) => (
                <Button variant="ghost" size="sm" key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
                  style={{ fontFamily: 'var(--mono)', fontSize: 11, textTransform: 'var(--caps)', padding: '2px 6px', borderRadius: 9999, cursor: 'pointer', border: '1px solid var(--line)', background: filter === f ? 'var(--accent-dim)' : 'transparent', color: filter === f ? 'var(--fg)' : 'var(--fg-muted)' }}>
                  {f === 'all' ? 'All' : f}
                </Button>
              ))}
              <Button variant="ghost" size="sm" type="button" aria-pressed={sort === 'longest'} onClick={() => setSort(sort === 'longest' ? 'order' : 'longest')}
                style={{ fontFamily: 'var(--mono)', fontSize: 11, padding: '2px 6px', borderRadius: 9999, cursor: 'pointer', border: '1px solid var(--line)', background: sort === 'longest' ? 'var(--accent-dim)' : 'transparent', color: sort === 'longest' ? 'var(--fg)' : 'var(--fg-muted)' }}>
                Longest first
              </Button>
            </div>
          </div>
          <div style={{ maxHeight: 380, overflowY: 'auto', overflowX: 'hidden', borderRadius: 8, border: '1px solid rgba(var(--fg-rgb), 0.08)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              <caption className="sr-only">Scenes: type, speakers, words, length and runtime by scene</caption>
              <thead style={{ position: 'sticky', top: 0, background: 'var(--bg-3)' }}>
                <tr>
                  <th scope="col" style={{ ...th, textAlign: 'left', width: '62%' }}>Scene</th>
                  <th scope="col" style={th}>Length</th>
                  <th scope="col" style={th}>Runtime</th>
                  <th scope="col" style={{ ...th, width: 36 }}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ s, type }) => {
                  const scene = scenesList[s.index];
                  const speakers = sceneCharMap[s.index]?.length ?? 0;
                  const words = sceneWordCounts[s.index] ?? 0;
                  const meta = [
                    scene && type ? sceneTypeLabel(scene, type) : '',
                    speakers ? `${speakers} speaker${speakers === 1 ? '' : 's'}` : 'no speakers',
                    words ? `${words.toLocaleString()}w` : '',
                    s.read ? `read ${formatRuntime(s.read)}` : `est ${formatRuntime(s.estimate)}`,
                  ].filter(Boolean).join(' · ');
                  return (
                    <tr key={s.index} aria-current={s.index === currentSceneIdx ? 'location' : undefined}
                      style={{ background: s.index === currentSceneIdx ? 'rgba(var(--accent-rgb), 0.08)' : undefined }}>
                      <td style={{ ...cell, textAlign: 'left', whiteSpace: 'normal', minWidth: 0 }}>
                        <Button variant="ghost" size="sm" type="button" onClick={() => onJump(s.index)}
                          aria-label={`Jump to scene ${s.index + 1}: ${s.heading}`}
                          style={{ background: 'none', border: 'none', padding: '4px 0', color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11, cursor: 'pointer', textAlign: 'left', minHeight: 24, maxWidth: '100%' }}>
                          <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {s.number}. {scene ? sceneLocation(scene) : s.heading}
                          </span>
                          <span style={{ display: 'block', color: 'var(--fg-dim)', marginTop: 2 }}>{meta}</span>
                        </Button>
                      </td>
                      <td style={cell}>{formatEighths(s.eighths)}</td>
                      <td style={cell}>{formatRuntime(s.runtime)}</td>
                      <td style={cell}>
                        <Button variant="ghost" size="sm" type="button" onClick={() => onRead(s.index)} aria-label={`Table read from scene ${s.index + 1}`} title="Table read from here"
                          style={{ width: 28, height: 28, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, border: '1px solid rgba(var(--fg-rgb), 0.14)', background: 'none', color: 'var(--fg-muted)', cursor: 'pointer' }}>
                          <Play size={12} aria-hidden />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {rows.length === 0 && <p style={{ fontSize: 12, color: 'var(--fg-muted)', padding: 12, margin: 0 }}>No scenes match that filter.</p>}
          </div>
        </>
      )}

      {characters.length > 0 && (
        <>
          <h2 style={{ ...head, marginTop: 24 }}>Who speaks</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
            <caption className="sr-only">Dialogue by character</caption>
            <thead>
              <tr>
                <th scope="col" style={{ ...th, textAlign: 'left', width: '40%' }}>Character</th>
                <th scope="col" style={th}>Words</th>
                <th scope="col" style={th}>Scenes</th>
                <th scope="col" style={th}>Talk time</th>
              </tr>
            </thead>
            <tbody>
              {characters.slice(0, 20).map((c) => {
                const stat = charStats?.find((cs) => cs.name === c.name);
                const open = openChar === c.name;
                return (
                  <React.Fragment key={c.name}>
                    <tr>
                      <th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {stat ? (
                          <Button variant="ghost" size="sm" aria-expanded={open} aria-label={`${c.name} details`} onClick={() => setOpenChar(open ? null : c.name)}
                            style={{ padding: '4px 0', height: 'auto', minHeight: 24, color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 500, justifyContent: 'flex-start', maxWidth: '100%' }}>
                            {open ? '▾' : '▸'} {c.name}
                          </Button>
                        ) : c.name}
                      </th>
                      <td style={cell}>{c.words.toLocaleString()}</td>
                      <td style={cell}>{c.scenes}</td>
                      <td style={cell}>{formatRuntime(c.talkTime)}</td>
                    </tr>
                    {stat && open && (
                      <tr>
                        <td colSpan={4} style={{ ...cell, textAlign: 'left', whiteSpace: 'normal', padding: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                            <div style={{ flex: 1, height: 3, background: 'var(--fill-strong)', borderRadius: 4 }}>
                              <div style={{ height: '100%', width: `${stat.dialoguePercentage}%`, background: 'var(--violet)', borderRadius: 4 }} />
                            </div>
                            <span style={{ color: 'var(--fg-muted)' }}>{stat.dialoguePercentage}% of dialogue · ~{stat.avgWordsPerLine} w/line</span>
                          </div>
                          <div style={{ color: 'var(--fg-dim)', marginBottom: 6 }}>
                            {c.speeches} speeches · first seen scene {sceneLabels?.[c.firstScene] ?? c.firstScene + 1}
                            {Object.keys(stat.speaksTo).length > 0 && <> · Shares scenes with: {Object.entries(stat.speaksTo).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name).join(', ')}</>}
                          </div>
                          {onRenameCharacter && (renaming?.name === c.name ? (
                            <form style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}
                              onSubmit={async (e) => {
                                e.preventDefault();
                                if (!renaming || renaming.busy) return;
                                setRenaming({ ...renaming, busy: true, error: null });
                                const problem = await onRenameCharacter(c.name, renaming.value);
                                setRenaming(problem ? { ...renaming, busy: false, error: problem } : null);
                              }}>
                              <label style={{ flex: 1, minWidth: 120 }}>
                                <span className="sr-only">New name for {c.name}</span>
                                <Input autoFocus value={renaming.value} maxLength={60} onChange={(e) => setRenaming({ ...renaming, value: e.target.value, error: null })} />
                              </label>
                              <Button type="submit" variant="quiet" size="sm" disabled={renaming.busy}>{renaming.busy ? 'Renaming…' : 'Rename'}</Button>
                              <Button type="button" variant="ghost" size="sm" onClick={() => setRenaming(null)}>Cancel</Button>
                              {renaming.error && <div role="alert" style={{ flexBasis: '100%', fontSize: 11, color: 'var(--danger)' }}>{renaming.error}</div>}
                            </form>
                          ) : (
                            <Button type="button" variant="ghost" size="sm" aria-label={`Rename ${c.name}`} onClick={() => setRenaming({ name: c.name, value: c.name, error: null, busy: false })}
                              style={{ padding: 0, height: 'auto', minHeight: 24, color: 'var(--violet)', fontSize: 11, textDecoration: 'underline' }}>Rename…</Button>
                          ))}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
