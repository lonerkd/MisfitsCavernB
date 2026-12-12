'use client';

import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { formatEighths, formatRuntime, type CharacterTiming, type ScriptTiming } from '@/lib/scriptos/timing';
import type { CharacterStats } from '@/lib/scriptos/characters';

const head: React.CSSProperties = { fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-muted)', margin: '0 0 12px', fontWeight: 400 };
const cell: React.CSSProperties = { padding: '6px 8px', borderBottom: '1px solid rgba(var(--fg-rgb), 0.06)', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg)', textAlign: 'right', whiteSpace: 'nowrap' };
const th: React.CSSProperties = { ...cell, fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-muted)', fontWeight: 400 };

/**
 * Runtime from the script's printed length (lib/scriptos/timing), per scene,
 * calibrated by what the table read measured; and who speaks how much.
 */
export function TimingPanel({ timing, characters, currentSceneIdx, onJump, onRead, targetMinutes, briefHref, charStats, onRenameCharacter }: {
  /** The old Character Report's numbers, folded into Who speaks (3.70 de-stack): share of dialogue, words a line, who they share scenes with. */
  charStats?: CharacterStats[];
  /** Rename a character everywhere. Resolves to a sentence when it cannot. */
  onRenameCharacter?: (from: string, to: string) => Promise<string | null>;
  timing: ScriptTiming;
  /** The length the project's brief aims for, if it says. */
  targetMinutes?: number | null;
  briefHref?: string;
  characters: CharacterTiming[];
  currentSceneIdx: number;
  onJump: (sceneIdx: number) => void;
  /** Start a table read from a scene's heading. */
  onRead: (sceneIdx: number) => void;
}) {
  const [openChar, setOpenChar] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ name: string; value: string; error: string | null; busy: boolean } | null>(null);
  const max = Math.max(1, ...timing.scenes.map((s) => s.runtime));
  const drift = timing.readScenes ? Math.round((timing.calibration - 1) * 100) : 0;

  return (
    <section aria-labelledby="timing-title" style={{ marginBottom: 40 }}>
      <h2 id="timing-title" style={head}>Runtime</h2>
      <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--fg-muted)', lineHeight: 1.6 }}>
        <strong style={{ color: 'var(--fg)' }}>{formatRuntime(timing.runtime)}</strong> from {timing.pages.toFixed(1)} printed pages
        {timing.readScenes
          ? <> · {timing.readScenes} scene{timing.readScenes === 1 ? '' : 's'} timed at a table read, reading {Math.abs(drift)}% {drift >= 0 ? 'longer' : 'shorter'} than a minute a page — the rest are scaled to match.</>
          : <> at about a minute a page. Run a table read to time scenes for real.</>}
      </p>
      {targetMinutes ? (() => {
        const ratio = timing.runtime / (targetMinutes * 60);
        const off = Math.round(Math.abs(ratio - 1) * 100);
        const color = ratio > 1.15 || ratio < 0.85 ? 'var(--warn)' : '#34c77b';
        return (
          <p style={{ margin: '-6px 0 14px', fontSize: 12, color: 'var(--fg-muted)' }}>
            <span style={{ color }}>●</span> The brief aims for <strong style={{ color: 'var(--fg)' }}>{targetMinutes} min</strong>
            {off < 3 ? ' — right on it.' : ` — ${off}% ${ratio > 1 ? 'over' : 'under'}.`}
            {briefHref && <> <a href={briefHref} style={{ color: 'var(--fg-muted)' }}>Change it</a></>}
          </p>
        );
      })() : briefHref ? (
        <p style={{ margin: '-6px 0 14px', fontSize: 12, color: 'var(--fg-muted)' }}>
          <a href={briefHref} style={{ color: 'var(--fg-muted)' }}>Set a target length in the project brief</a> to measure the script against it.
        </p>
      ) : null}

      {timing.scenes.length > 0 && (
        <div role="img" aria-label={`Scene lengths: ${timing.scenes.length} scenes, longest ${formatRuntime(max)}`}
          style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 56, padding: 4, borderRadius: 8, background: 'rgba(var(--fg-rgb), 0.03)', marginBottom: 14 }}>
          {timing.scenes.map((s) => (
            <div key={s.index} title={`${s.number}. ${s.heading} · ${formatRuntime(s.runtime)}${s.read ? ' (read)' : ''}`}
              style={{
                flex: `${Math.max(0.6, s.runtime)} 1 0`, minWidth: 3, borderRadius: 4,
                height: `${Math.max(12, (s.runtime / max) * 100)}%`,
                background: s.read ? '#34c77b' : `rgba(129,140,248,${0.35 + 0.5 * s.dialogueShare})`,
                outline: s.index === currentSceneIdx ? '1px solid rgba(var(--ink-rgb), 0.7)' : undefined,
              }} />
          ))}
        </div>
      )}

      {timing.scenes.length > 0 && (
        <div style={{ maxHeight: 360, overflowY: 'auto', borderRadius: 8, border: '1px solid rgba(var(--fg-rgb), 0.08)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <caption className="sr-only">Runtime by scene</caption>
            <thead style={{ position: 'sticky', top: 0, background: 'var(--bg-3)' }}>
              <tr>
                <th scope="col" style={{ ...th, textAlign: 'left' }}>Scene</th>
                <th scope="col" style={th}>Length</th>
                <th scope="col" style={th}>Estimate</th>
                <th scope="col" style={th}>Read</th>
                <th scope="col" style={th}>Runtime</th>
                <th scope="col" style={th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {timing.scenes.map((s) => (
                <tr key={s.index} aria-current={s.index === currentSceneIdx ? 'location' : undefined}
                  style={{ background: s.index === currentSceneIdx ? 'rgba(var(--accent-rgb), 0.08)' : undefined }}>
                  <td style={{ ...cell, textAlign: 'left', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <button type="button" onClick={() => onJump(s.index)}
                      style={{ background: 'none', border: 'none', padding: '4px 0', color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11, cursor: 'pointer', textAlign: 'left', minHeight: 24 }}>
                      {s.number}. {s.heading}
                    </button>
                  </td>
                  <td style={cell}>{formatEighths(s.eighths)}</td>
                  <td style={{ ...cell, color: 'var(--fg-muted)' }}>{formatRuntime(s.estimate)}</td>
                  <td style={{ ...cell, color: s.read ? 'var(--ok)' : 'var(--fg-muted)' }}>{s.read ? formatRuntime(s.read) : '—'}</td>
                  <td style={cell}>{formatRuntime(s.runtime)}</td>
                  <td style={cell}>
                    <button type="button" onClick={() => onRead(s.index)} aria-label={`Table read from scene ${s.index + 1}`} title="Table read from here"
                      style={{ width: 28, height: 28, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, border: '1px solid rgba(var(--fg-rgb), 0.14)', background: 'none', color: 'var(--fg-muted)', cursor: 'pointer' }}>
                      <Play size={11} aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {characters.length > 0 && (
        <>
          <h2 style={{ ...head, marginTop: 28 }}>Who speaks</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <caption className="sr-only">Dialogue by character</caption>
            <thead>
              <tr>
                <th scope="col" style={{ ...th, textAlign: 'left' }}>Character</th>
                <th scope="col" style={th}>Speeches</th>
                <th scope="col" style={th}>Words</th>
                <th scope="col" style={th}>Scenes</th>
                <th scope="col" style={th}>Talk time</th>
                <th scope="col" style={th}>First seen</th>
              </tr>
            </thead>
            <tbody>
              {characters.slice(0, 20).map((c) => {
                const stat = charStats?.find((cs) => cs.name === c.name);
                const open = openChar === c.name;
                return (
                  <React.Fragment key={c.name}>
                    <tr>
                      <th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: 500 }}>
                        {stat ? (
                          <button type="button" aria-expanded={open} aria-label={`${c.name} details`} onClick={() => setOpenChar(open ? null : c.name)}
                            style={{ background: 'none', border: 'none', padding: '4px 0', color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 500, cursor: 'pointer', textAlign: 'left', minHeight: 24 }}>
                            {open ? '▾' : '▸'} {c.name}
                          </button>
                        ) : c.name}
                      </th>
                      <td style={cell}>{c.speeches}</td>
                      <td style={cell}>{c.words.toLocaleString()}</td>
                      <td style={cell}>{c.scenes}</td>
                      <td style={cell}>{formatRuntime(c.talkTime)}</td>
                      <td style={cell}>Scene {c.firstScene + 1}</td>
                    </tr>
                    {stat && open && (
                      <tr>
                        <td colSpan={6} style={{ ...cell, textAlign: 'left', whiteSpace: 'normal', padding: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                            <div style={{ flex: 1, height: 3, background: 'var(--fill-strong)', borderRadius: 4 }}>
                              <div style={{ height: '100%', width: `${stat.dialoguePercentage}%`, background: 'var(--violet)', borderRadius: 4 }} />
                            </div>
                            <span style={{ color: 'var(--fg-muted)' }}>{stat.dialoguePercentage}% of dialogue · ~{stat.avgWordsPerLine} w/line</span>
                          </div>
                          {Object.keys(stat.speaksTo).length > 0 && (
                            <div style={{ color: 'var(--fg-dim)', marginBottom: onRenameCharacter ? 6 : 0 }}>Shares scenes with: {Object.entries(stat.speaksTo).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name).join(', ')}</div>
                          )}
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
                                <input autoFocus value={renaming.value} maxLength={60} onChange={(e) => setRenaming({ ...renaming, value: e.target.value, error: null })}
                                  style={{ width: '100%', boxSizing: 'border-box', padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--fg)', fontSize: 12 }} />
                              </label>
                              <button type="submit" disabled={renaming.busy} style={{ minHeight: 32, padding: '0 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--fg)', fontSize: 12, cursor: 'pointer' }}>{renaming.busy ? 'Renaming…' : 'Rename'}</button>
                              <button type="button" onClick={() => setRenaming(null)} style={{ minHeight: 32, padding: '0 10px', borderRadius: 8, border: 'none', background: 'transparent', color: 'var(--fg-muted)', fontSize: 12, cursor: 'pointer' }}>Cancel</button>
                              {renaming.error && <div role="alert" style={{ flexBasis: '100%', fontSize: 11, color: 'var(--danger)' }}>{renaming.error}</div>}
                            </form>
                          ) : (
                            <button type="button" aria-label={`Rename ${c.name}`} onClick={() => setRenaming({ name: c.name, value: c.name, error: null, busy: false })}
                              style={{ padding: 0, border: 'none', background: 'transparent', color: 'var(--violet)', fontSize: 11, textDecoration: 'underline', cursor: 'pointer' }}>Rename…</button>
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
