'use client';

// The lined script laid on the pages the crew holds (BACKLOG 3.51, slice 19): the scene's lines through the same pagination the PDF
// uses, with each take's bar drawn beside the rows it covers, broken at the page and marked with an arrow where it carries on.
import React, { useMemo } from 'react';
import { paginate } from '@/lib/scriptos/paginate';
import { pagedSpans, type ScriptTake } from '@/lib/studio/lined-script';
import type { LiningLine } from '@/lib/film/lining-lines';

/** Words kept whole, ten characters to the inch (the typeface the pages are set in). */
export function wrapMono(text: string, width: number): string[] {
  const max = Math.max(1, Math.floor(width * 10));
  const out: string[] = [];
  let cur = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while (word.length > max) { if (cur) { out.push(cur); cur = ''; } out.push(word.slice(0, max)); word = word.slice(max); }
    if (cur && cur.length + 1 + word.length > max) { out.push(cur); cur = word; } else cur = cur ? `${cur} ${word}` : word;
  }
  if (cur || !out.length) out.push(cur);
  return out;
}

export function PagedLinedScript({ lines, takes, label }: { lines: LiningLine[]; takes: ScriptTake[]; label: string }) {
  const { pages, spans } = useMemo(() => {
    const pages = paginate(lines, { wrap: wrapMono });
    return { pages, spans: pagedSpans(pages, takes, lines.length) };
  }, [lines, takes]);
  return (
    <div aria-label={label} style={{ display: 'grid', gap: 16 }} data-testid="paged-lined-script">
      {pages.map((page, pi) => (
        <section key={pi} aria-label={`Page ${pi + 1}`} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: 12, background: 'var(--surface)' }}>
          <div className={'hint'} style={{ fontSize: 'var(--text-2xs)', color: 'var(--fg-muted)', textAlign: 'right', marginBottom: 4 }}>Page {pi + 1}</div>
          <div style={{ display: 'grid', gridTemplateColumns: `${'22px '.repeat(takes.length)}1fr`, fontFamily: 'var(--mono, monospace)', fontSize: 12, lineHeight: 1.5 }}>
            {page.ops.map((op, row) => (
              <div key={row} style={{ display: 'contents' }}>
                {takes.map((k) => {
                  const piece = spans.find((p) => p.take_id === k.id && p.page === pi && row >= p.fromRow && row <= p.toRow);
                  const arrow = piece && ((row === piece.fromRow && piece.continuesBefore) ? '↑' : (row === piece.toRow && piece.continuesAfter) ? '↓' : '');
                  return (
                    <span key={k.id} aria-label={piece ? `Take ${k.take}${k.circle ? ' circled' : ''}${arrow === '↑' ? ', carries on from the page before' : arrow === '↓' ? ', carries on to the next page' : ''}` : undefined}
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
