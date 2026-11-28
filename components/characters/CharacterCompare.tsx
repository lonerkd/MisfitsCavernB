'use client';

// Two characters side by side: what the script says (lines, words, scenes, when they first and last appear, the scenes they share) and
// what the writer has put on each card (craft fields, arc beats, a named relationship between them). Derived and stored data only; nothing here writes.
import React, { useMemo, useState } from 'react';
import { Columns2 } from 'lucide-react';
import { compareCharacters } from '@/lib/characters/compare';
import { CARD_FIELDS, CARD_LABELS } from '@/lib/characters/cards';
import { beatsFor, relationshipsOf } from '@/lib/characters/arcs';
import type { ScriptCharacter } from '@/components/studio/production/useScriptCharacters';
import type { CharacterDepth } from './CharacterCardDetail';
import type { ScriptLine, Scene } from '@/lib/scriptos/types';
import s from '@/components/studio/studio.module.css';

export function CharacterCompare({ chars, reading, depth }: { chars: ScriptCharacter[]; reading: { lines: ScriptLine[]; scenes: Scene[]; rejectedNames: string[] }; depth: CharacterDepth }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const cmp = useMemo(() => (a && b && a !== b ? compareCharacters(reading.lines, reading.scenes, a, b, { rejectedNames: reading.rejectedNames }) : null), [a, b, reading]);
  const ca = chars.find((c) => c.name === a);
  const cb = chars.find((c) => c.name === b);
  const cardOf = (c?: ScriptCharacter) => (c?.row ? depth.cards.find((x) => x.character_id === c.row!.id) ?? null : null);
  const named = ca?.row && cb?.row ? relationshipsOf(depth.rels, ca.row.id).filter((r) => r.otherId === cb.row!.id) : [];

  const stat = (label: string, x: string | number, y: string | number) => (
    <tr key={label} style={{ borderTop: '1px solid var(--border)' }}>
      <th scope="row" style={{ textAlign: 'left', fontWeight: 400, color: 'var(--fg-muted)', padding: '4px 6px 4px 0' }}>{label}</th>
      <td style={{ padding: '4px 6px' }}>{x}</td>
      <td style={{ padding: '4px 6px' }}>{y}</td>
    </tr>
  );

  return (
    <div data-testid="character-compare" style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
      <div className={s.panelTitle} style={{ margin: 0 }}><Columns2 size={14} aria-hidden /> Compare two characters</div>
      <div className={s.row} style={{ gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
        {[[a, setA, 'First character'], [b, setB, 'Second character']].map(([v, set, label]) => (
          <select key={label as string} className={s.input} style={{ padding: '6px 8px', fontSize: 12 }} aria-label={label as string} value={v as string} onChange={(e) => (set as (x: string) => void)(e.target.value)}>
            <option value="">{label as string}…</option>
            {chars.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        ))}
      </div>
      {!cmp && <p className={s.hint}>Pick two different characters to see them side by side.</p>}
      {cmp && (
        <div role="region" aria-label="Comparison" tabIndex={0} style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', minWidth: 320, borderCollapse: 'collapse', fontSize: 12, color: 'var(--fg)' }}>
            <thead><tr style={{ textAlign: 'left' }}><th scope="col" /><th scope="col" style={{ padding: '4px 6px', color: ca?.color }}>{cmp.a.name}</th><th scope="col" style={{ padding: '4px 6px', color: cb?.color }}>{cmp.b.name}</th></tr></thead>
            <tbody>
              {stat('Lines', cmp.a.lines, cmp.b.lines)}
              {stat('Words', cmp.a.words, cmp.b.words)}
              {stat('Share of dialogue', `${cmp.a.share}%`, `${cmp.b.share}%`)}
              {stat('Words per line', cmp.a.avgWords, cmp.b.avgWords)}
              {stat('Scenes', cmp.a.scenes, cmp.b.scenes)}
              {stat('First, last scene', cmp.a.first ? `${cmp.a.first} to ${cmp.a.last}` : 'none', cmp.b.first ? `${cmp.b.first} to ${cmp.b.last}` : 'none')}
              {stat('Arc beats', ca?.row ? beatsFor(depth.beats, ca.row.id).length : 0, cb?.row ? beatsFor(depth.beats, cb.row.id).length : 0)}
              {CARD_FIELDS.map((k) => stat(CARD_LABELS[k].label, cardOf(ca)?.[k] || '–', cardOf(cb)?.[k] || '–'))}
            </tbody>
          </table>
          <p className={s.hint} style={{ marginTop: 8 }}>
            {cmp.sharedScenes.length ? `Together in ${cmp.sharedScenes.length} scene${cmp.sharedScenes.length === 1 ? '' : 's'} (${cmp.sharedScenes.slice(0, 12).join(', ')}${cmp.sharedScenes.length > 12 ? '…' : ''}), ${cmp.turns} turn${cmp.turns === 1 ? '' : 's'} answering each other.` : 'They never speak in the same scene.'}
            {named.length > 0 && ` Named: ${named.map((n) => (n.outgoing ? `${cmp.a.name} is ${n.rel.kind.toLowerCase()} to ${cmp.b.name}` : `${cmp.b.name} is ${n.rel.kind.toLowerCase()} to ${cmp.a.name}`)).join('; ')}.`}
          </p>
        </div>
      )}
    </div>
  );
}
