'use client';
import React, { useDeferredValue, useMemo } from 'react';
import { sceneNumbers } from '@/lib/scriptos/scene-numbers';
import { parseStyles } from '@/lib/scriptos/element-styles';
import type { ScriptLine } from '@/lib/scriptos/types';
import { usePhoneLayout } from '@/lib/os/usePhone';
import { LinePreview } from '@/components/editor/editorPageParts';
import type { EditorCtx } from './editorCtx';

/**
 * The preview page — ScriptOS's primary surface (owner, Dec 11 2026: "the
 * preview should be the first one"). The page carries its own ink tokens
 * (--page-* / --page-night-*) in every theme: theme --fg colours on a print
 * page were the paper/default contrast bug (light text on white in dark
 * themes, dark text on the night page in paper).
 */

const PAGE_LINES = 55;

type PreviewPageProps = { lines: ScriptLine[]; start: number; sceneNumbers: Array<string | undefined>; nightModePreview: boolean; showSceneNumbers: boolean; compact: boolean; styles: string };

/** A page of the preview. Memoised on what it shows, so typing on page 90 of a feature does not rebuild pages 1 to 89, and a
 * page far off screen is not laid out until it is near (content-visibility). */
const PreviewPage = React.memo(function PreviewPage({ lines, start, sceneNumbers, nightModePreview, showSceneNumbers, compact, styles }: PreviewPageProps) {
  const chosen = parseStyles(styles);
  return (
    // content-visibility clips paint to this box: it reaches 56px past the text each side, so the scene numbers in the
    // margins (-44px) still show (a phone shows none).
    <div style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 900px', ...(compact ? {} : { margin: '0 -48px', padding: '0 48px' }) }}>
      {start > 0 && (
        <div style={{ borderTop: `1px dashed ${nightModePreview ? 'var(--page-night-dim)' : 'var(--page-dim)'}`, margin: '24px 0', position: 'relative' }}>
          <span style={{ position: 'absolute', right: 0, top: -10, fontSize: 11, color: nightModePreview ? 'var(--page-night-dim)' : 'var(--page-dim)', fontFamily: 'var(--script)', background: nightModePreview ? 'var(--page-night-bg)' : 'var(--page-bg)', padding: '0 8px' }}>Page {Math.floor(start / PAGE_LINES) + 1}</span>
        </div>
      )}
      {lines.map((line, k) => (
        <LinePreview key={start + k} compact={compact} line={line} index={start + k} nightModePreview={nightModePreview} sceneNumber={sceneNumbers[k]} showSceneNumbers={showSceneNumbers} elementStyle={chosen[line.type as keyof typeof chosen]} />
      ))}
    </div>
  );
}, (a, b) => a.start === b.start && a.nightModePreview === b.nightModePreview && a.showSceneNumbers === b.showSceneNumbers && a.compact === b.compact && a.styles === b.styles
  && a.lines.length === b.lines.length
  && a.lines.every((l, i) => { const m = l.meta ?? l.metadata, n = b.lines[i].meta ?? b.lines[i].metadata; return l.type === b.lines[i].type && l.text === b.lines[i].text && !!m?.isContinued === !!n?.isContinued && !!m?.isDualDialogue === !!n?.isDualDialogue; })
  && a.sceneNumbers.every((n, i) => n === b.sceneNumbers[i]));

export function PreviewView({ ctx }: { ctx: EditorCtx }) {
  const { nightModePreview, showSceneNumbers, showWatermark, titlePage } = ctx;
  // The preview trails typing by a frame instead of blocking it: a long script is parsed and laid out at low priority.
  const lines: ScriptLine[] = useDeferredValue(ctx.lines);
  const { phone } = usePhoneLayout();
  // Scene numbers in one pass (the old per-line `indexOf` was quadratic: a 400-scene script did 400 searches of its scene list per line).
  // The numbers the PDF and the FDX print too: 1, 2, 3, or the locked ones with their letters (`scene-numbers.ts`).
  const pages = useMemo(() => {
    const numbers = sceneNumbers(lines);
    const out: Array<{ start: number; lines: ScriptLine[]; sceneNumbers: Array<string | undefined> }> = [];
    for (let start = 0; start < lines.length; start += PAGE_LINES) {
      const slice = lines.slice(start, start + PAGE_LINES);
      out.push({ start, lines: slice, sceneNumbers: slice.map((_, k) => numbers.get(start + k)) });
    }
    return out;
  }, [lines]);
  return (
            <div data-preview-page={nightModePreview ? 'night' : 'day'} tabIndex={0} role="region" aria-label="Script preview" style={{ flex: 1, overflowY: 'auto', padding: phone ? '32px 20px' : '60px 80px', width: '100%', maxWidth: 850, margin: '20px auto', background: nightModePreview ? 'var(--page-night-bg)' : 'var(--page-bg)', color: nightModePreview ? 'var(--page-night-ink)' : 'var(--page-ink)', boxShadow: '0 0 40px rgba(var(--scrim-rgb), 0.5)', borderRadius: 4, position: 'relative' }}>
              <div style={{ position: 'absolute', top: 24, right: 40, fontSize: 11, color: nightModePreview ? 'var(--page-night-dim)' : 'var(--page-dim)', fontFamily: 'var(--script)' }}>Page 1</div>
              {showWatermark && (
                <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%) rotate(-30deg)', fontSize: 80, fontWeight: 900, color: 'rgba(var(--scrim-rgb), 0.04)', textTransform: 'uppercase', fontFamily: 'var(--script)', pointerEvents: 'none', whiteSpace: 'nowrap', zIndex: 0 }}>DRAFT</div>
              )}
              {titlePage.title && (
                <div style={{ textAlign: 'center', marginBottom: 48, paddingTop: 40 }}>
                  <div style={{ fontSize: 20, fontWeight: 700, textTransform: 'uppercase', fontFamily: 'var(--script)', marginBottom: 24 }}>{titlePage.title}</div>
                  {titlePage.credit && <div style={{ fontSize: 12, fontFamily: 'var(--script)', marginBottom: 4 }}>{titlePage.credit}</div>}
                  {titlePage.author && <div style={{ fontSize: 12, fontFamily: 'var(--script)', marginBottom: 16 }}>{titlePage.author}</div>}
                  {titlePage.draftDate && <div style={{ fontSize: 11, fontFamily: 'var(--script)', color: nightModePreview ? 'var(--page-night-dim)' : 'var(--page-dim)' }}>{titlePage.draftDate}</div>}
                  <hr style={{ margin: '32px auto', width: 120, border: 'none', borderTop: `1px solid ${nightModePreview ? 'var(--page-night-dim)' : 'var(--page-dim)'}` }} />
                </div>
              )}
              {lines.length === 0 ? (
                <div style={{ textAlign: 'center', color: nightModePreview ? 'var(--page-night-dim)' : 'var(--page-dim)', marginTop: 48, fontStyle: 'italic' }}>Start writing to see preview</div>
              ) : (
                pages.map((pg) => (
                  <PreviewPage key={pg.start} lines={pg.lines} start={pg.start} sceneNumbers={pg.sceneNumbers} nightModePreview={nightModePreview} showSceneNumbers={showSceneNumbers} compact={phone} styles={titlePage.styles ?? ''} />
                ))
              )}
            </div>
          
  );
}
