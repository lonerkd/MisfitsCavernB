'use client';

// The lined script laid on the pages the crew holds (BACKLOG 3.51, slice 19): the scene's lines through the same pagination the PDF
// uses, with each take's bar drawn beside the rows it covers, broken at the page and marked with an arrow where it carries on.
import React, { useMemo } from 'react';
import type { ScriptTake } from '@/lib/studio/lined-script';
import { barAt, linedPages, wrapMono } from '@/lib/studio/lined-pages';
import type { LiningLine } from '@/lib/film/lining-lines';

export { wrapMono };

export function PagedLinedScript({ lines, takes, label }: { lines: LiningLine[]; takes: ScriptTake[]; label: string }) {
  const { pages, spans } = useMemo(() => linedPages(lines, takes), [lines, takes]);
  return (
    <div aria-label={label} style={{ display: 'grid', gap: 16 }} data-testid="paged-lined-script">
      {pages.map((page, pi) => (
        <section key={pi} aria-label={`Page ${pi + 1}`} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: 12, background: 'var(--surface)' }}>
          <div className={'hint'} style={{ fontSize: 'var(--text-2xs)', color: 'var(--fg-muted)', textAlign: 'right', marginBottom: 4 }}>Page {pi + 1}</div>
          <div style={{ display: 'grid', gridTemplateColumns: `${'22px '.repeat(takes.length)}1fr`, fontFamily: 'var(--mono, monospace)', fontSize: 12, lineHeight: 1.5 }}>
            {page.ops.map((op, row) => (
              <div key={row} style={{ display: 'contents' }}>
                {takes.map((k) => {
                  const bar = barAt(spans, k.id, pi, row);
                  const piece = bar?.piece;
                  const arrow = bar?.arrow ?? '';
                  return (
                    <span key={k.id} aria-label={piece ? `Take ${k.take}${k.circle ? ' circled' : ''}${arrow === '↕' ? ', carries on from the page before and to the next page' : arrow === '↑' ? ', carries on from the page before' : arrow === '↓' ? ', carries on to the next page' : ''}` : undefined}
                      style={{ display: 'flex', justifyContent: 'center', borderLeft: piece ? `2px ${piece.off_camera ? 'dotted' : 'solid'} ${piece.circle ? 'var(--warn)' : 'var(--fg-muted)'}` : undefined, fontSize: 'var(--text-2xs)', color: 'var(--fg-muted)', marginLeft: 8 }}>{arrow}</span>
                  );
                })}
                <span style={{ whiteSpace: 'pre', paddingLeft: Math.max(0, Math.round((op.x - 1.5) * 10)) * 7 }}>{op.text}</span>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
