'use client';

// One change of a merge, as a card: a change only the other side made (take it or leave it), or a clash both sides made
// (keep mine, take theirs, or both). Shared by the branch merge (`ScriptBranches`) and Compare's review mode
// (`ReviewChanges`); the merge itself is `lib/scriptos/merge.ts`.

import React from 'react';
import type { MergeChoice, MergeChunk } from '@/lib/scriptos/merge';

export const CHUNK_BTN: React.CSSProperties = { fontSize: 11, background: 'transparent', border: '1px solid rgba(var(--ink-rgb), 0.1)', borderRadius: 4, padding: '4px 8px', color: 'var(--fg-muted)', cursor: 'pointer', minHeight: 28 };
const BTN = CHUNK_BTN;
const tint = (tone: string, pct: number) => `color-mix(in srgb, ${tone} ${pct}%, transparent)`;

/** The lines of a chunk, shown as text with its line breaks; an empty stretch says so. */
function Lines({ lines, tone, mark, label }: { lines: string[]; tone: string; mark: string; label: string }) {
  const text = lines.join('\n').trim();
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 11, color: 'var(--fg-muted)', marginBottom: 4 }}><span aria-hidden>{mark} </span>{label}</div>
      <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'var(--mono)', fontSize: 12, lineHeight: 1.5, color: 'var(--fg)', background: tint(tone, 12), border: `1px solid ${tint(tone, 30)}`, borderRadius: 8, padding: '6px 8px', minHeight: 28 }}>
        {text || <em style={{ color: 'var(--fg-dim)' }}>(nothing: cut)</em>}
      </pre>
    </div>
  );
}

export function ChunkCard({ chunk, idx, choice, onPick, stacked, otherTitle, number, baseLabel = 'Was' }: {
  chunk: MergeChunk; idx: number; choice: MergeChoice | undefined; onPick: (i: number, c: MergeChoice) => void; stacked: boolean; otherTitle: string;
  /** The change's place in the list, said on its card and its checkbox, so two changes in one scene are told apart. */
  number?: number;
  /** What the left side is called: what it said before (a merge), or the draft now (a review). */
  baseLabel?: string;
}) {
  const scene = 'scene' in chunk && chunk.scene ? chunk.scene : 'Before the first scene';
  const row: React.CSSProperties = { display: 'flex', gap: 10, flexDirection: stacked ? 'column' : 'row' };
  if (chunk.kind === 'theirs') {
    const take = choice !== 'ours';
    return (
      <li style={{ border: '1px solid rgba(var(--ink-rgb), 0.1)', borderRadius: 8, padding: 12, opacity: take ? 1 : 0.65 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-strong)', flex: 1 }}>{number ? `${number} · ` : ''}{scene}</span>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--fg)', cursor: 'pointer' }}>
            <input type="checkbox" checked={take} onChange={(e) => onPick(idx, e.target.checked ? 'theirs' : 'ours')} aria-label={number ? `Take change ${number}, in ${scene}` : `Take this change in ${scene}`} />
            Take this change
          </label>
        </div>
        <div style={row}>
          <Lines lines={chunk.base} tone="var(--danger)" mark="−" label={baseLabel} />
          <Lines lines={chunk.lines} tone="var(--ok)" mark="+" label={`In “${otherTitle}”`} />
        </div>
      </li>
    );
  }
  if (chunk.kind !== 'clash') return null;
  const options: { id: MergeChoice; label: string }[] = [{ id: 'ours', label: 'Keep mine' }, { id: 'theirs', label: 'Take theirs' }, { id: 'both', label: 'Both, mine first' }];
  return (
    <li style={{ border: `1px solid ${choice ? 'rgba(var(--ink-rgb), 0.1)' : tint('var(--warn)', 55)}`, borderRadius: 8, padding: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg-strong)', flex: 1 }}><span aria-hidden>⚠ </span>Both changed this · {scene}</span>
        <div role="radiogroup" aria-label={`Clash in ${scene}`} style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {options.map((o) => (
            <button key={o.id} role="radio" aria-checked={choice === o.id} onClick={() => onPick(idx, o.id)}
              style={{ ...BTN, color: choice === o.id ? 'var(--fg-strong)' : 'var(--fg-muted)', background: choice === o.id ? 'rgba(var(--ink-rgb), 0.14)' : 'transparent', fontWeight: choice === o.id ? 600 : 400 }}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <div style={row}>
        <Lines lines={chunk.ours} tone="var(--info)" mark="◧" label="Mine" />
        <Lines lines={chunk.theirs} tone="var(--warn)" mark="◨" label={`“${otherTitle}”`} />
      </div>
      {chunk.base.length > 0 && <details style={{ marginTop: 8, fontSize: 12, color: 'var(--fg-muted)' }}><summary style={{ cursor: 'pointer' }}>What it said before either change</summary><Lines lines={chunk.base} tone="var(--fg-dim)" mark="" label="Before" /></details>}
    </li>
  );
}
