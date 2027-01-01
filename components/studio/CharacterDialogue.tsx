'use client';

// One character's dialogue across the whole script (BACKLOG 3.58, Dialogue): pick who, read their speeches in order with the scene of
// each, and jump to the line in the editor. Read-only; derived from the parse the bible already loaded, nothing is stored.
import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { dialogueOf, speakers } from '@/lib/scriptos/dialogue';
import { Button } from '@/components/ui/Button';
import { VerticalFadeScroller } from '@/components/ui/fades';
import { Select } from '@/components/ui/Select';
import { useStudio } from './StudioContext';
import type { ScriptLine, Scene } from '@/lib/scriptos/types';
import s from './studio.module.css';

export function CharacterDialogue({ reading }: { reading: { lines: ScriptLine[]; scenes: Scene[] } }) {
  const { scriptId } = useStudio();
  const router = useRouter();
  const { lines, scenes } = reading;
  const names = useMemo(() => speakers(lines, scenes), [lines, scenes]);
  const [picked, setPicked] = useState<string | null>(null);
  const who = picked && names.includes(picked) ? picked : names[0] ?? null;
  const read = useMemo(() => (who ? dialogueOf(lines, scenes, who) : null), [lines, scenes, who]);

  return (
    <section data-testid="character-dialogue" aria-label="Dialogue" style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
      <div className={s.panelTitle} style={{ margin: 0 }}>Dialogue</div>
      {!who || !read ? (
        <p className={s.hint} style={{ margin: '6px 0 0' }}>No one speaks in this script yet.</p>
      ) : (
        <>
          <p className={s.hint} style={{ margin: '6px 0 24px' }}>
            Everything one character says, in script order. {who} has {read.speeches.length} {read.speeches.length === 1 ? 'speech' : 'speeches'} in {read.scenes} {read.scenes === 1 ? 'scene' : 'scenes'}: {read.share}% of the spoken words.
          </p>
          <Select label="Character" size="sm" value={who} onChange={(e) => setPicked(e.target.value)} data-testid="dialogue-picker">
            {names.map((n) => <option key={n} value={n}>{n}</option>)}
          </Select>
          <VerticalFadeScroller maxHeight={read.speeches.length > 6 ? '55dvh' : 'none'} aria-label={read.speeches.length > 6 ? 'All speeches' : undefined} style={{ marginTop: 10 }}>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {read.speeches.map((sp) => (
              <li key={sp.line} data-testid="dialogue-speech" style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, color: 'var(--fg-muted)', minWidth: 64 }}>{sp.scene === null ? 'Before scene 1' : `Scene ${sp.sceneNumber || sp.scene + 1}`}</span>
                <span style={{ flex: 1, minWidth: 160, fontSize: 13, color: 'var(--fg)' }}>{sp.text}</span>
                {scriptId && (
                  <Button variant="quiet" size="sm" type="button"
                    aria-label={`Open ${who}'s speech at line ${sp.line + 1} in the editor`}
                    onClick={() => router.push(`/editor?script=${scriptId}&line=${sp.line}`)}>
                    Line {sp.line + 1}
                  </Button>
                )}
              </li>
            ))}
          </ol>
          </VerticalFadeScroller>
        </>
      )}
    </section>
  );
}
