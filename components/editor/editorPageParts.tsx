'use client';

import { withoutNumber } from '@/lib/scriptos/scene-numbers';
import React from 'react';
import type { ScriptLine, LineType } from '@/lib/scriptos/types';

/* Print ink on the preview page: page tokens, not literals or theme --fg
   (S1 theme truth, Dec 11 2026 — see --page-* in globals.css). */
export const PRINT_COLORS: Record<string, string> = {
  slug: 'var(--page-ink)',
  character: 'var(--page-ink)',
  dialogue: 'var(--page-ink)',
  parenthetical: 'var(--page-ink)',
  transition: 'var(--page-ink)',
  action: 'var(--page-ink)',
  note: 'var(--page-note)'
};

export const TEMPLATES: Record<string, string> = {
  'blank': '',
  'feature': `FADE IN:

EXT. CITY SKYLINE - DAWN

The sun barely crests the horizon. A new day. A new beginning.

INT. APARTMENT - CONTINUOUS

PROTAGONIST (30s, determined) sits at the edge of a bed.

PROTAGONIST
Today is the day.

CUT TO:

EXT. STREET - DAY

Protagonist walks with purpose. The world moves around them.
`,
  'short': `FADE IN:

INT. ROOM - NIGHT

A single lamp illuminates a desk. Papers everywhere.

CHARACTER sits, staring at something we can't see.

CHARACTER
(whispers)
It was always going to end this way.

FADE OUT.
`,
  'tv-cold-open': `COLD OPEN

FADE IN:

EXT. LOCATION - NIGHT

Establishing shot. Tension in the air.

INT. LOCATION - CONTINUOUS

CHARACTER A enters. Stops dead.

CHARACTER A
What happened here?

CHARACTER B (O.S.)
You don't want to know.

SMASH CUT TO:

MAIN TITLES

END COLD OPEN
`,
};

export const PLACEHOLDER = `Start writing — try "FADE IN:" or "INT. LOCATION - DAY"`;

export const TRANSITIONS = ['CUT TO:', 'FADE IN:', 'FADE OUT.', 'FADE TO BLACK.', 'DISSOLVE TO:', 'SMASH CUT TO:', 'MATCH CUT TO:', 'INTERCUT WITH:', 'JUMP CUT TO:', 'TIME CUT:'];

export const ELEMENT_STATUS: Record<string, { label: string; hint: string }> = {
  slug: { label: 'Scene Heading', hint: 'Enter → Action' },
  action: { label: 'Action', hint: 'Enter → Action · Tab → Character' },
  character: { label: 'Character', hint: 'Enter → Dialogue' },
  dialogue: { label: 'Dialogue', hint: 'Enter → Character · Tab → Parenthetical' },
  parenthetical: { label: 'Parenthetical', hint: 'Enter → Dialogue' },
  transition: { label: 'Transition', hint: 'Enter → Scene Heading' },
  shot: { label: 'Shot', hint: 'Enter → Action' },
  empty: { label: 'New Line', hint: 'Tab → cycle element type' },
};

export const MAX_HISTORY = 50;

export const TAB_TYPE_CYCLE: LineType[] = ['action', 'character', 'parenthetical', 'dialogue', 'transition'];

export function stripLineDecoration(text: string): string {
  return text.trim().replace(/^\(/, '').replace(/\)$/, '').replace(/\s+TO:$/i, '').trim();
}

export function toSentenceCase(text: string): string {
  const wasAllCaps = text === text.toUpperCase() && /[A-Z]/.test(text);
  return wasAllCaps ? text.charAt(0) + text.slice(1).toLowerCase() : text;
}

export function transformLineForType(text: string, type: LineType): string {
  const bare = stripLineDecoration(text);
  switch (type) {
    case 'slug': {
      const head = bare.toUpperCase();
      return /^(INT\.?\/EXT|I\/E|INT|EXT|EST)[.\s]/.test(head) ? head : `INT. ${head}`;
    }
    case 'character':
      return bare.toUpperCase();
    case 'parenthetical':
      return `(${bare.toLowerCase()})`;
    case 'transition':
      return /\bTO:$/i.test(bare) ? bare.toUpperCase() : `${bare.toUpperCase()} TO:`;
    case 'dialogue':
    case 'action':
    default:
      return toSentenceCase(bare);
  }
}

/** `compact` is a phone: the page's indents shrink so a speech keeps a readable column instead of one word a line. */
export function LinePreview({ line, index, nightModePreview, sceneNumber, showSceneNumbers, compact, elementStyle }: { line: ScriptLine; index: number; nightModePreview: boolean; sceneNumber?: string; showSceneNumbers?: boolean; compact?: boolean; elementStyle?: string }) {
  // A look the writer chose for this kind of line on the Title Page (bold, italic, both); the PDF draws the same.
  const chosen: React.CSSProperties = elementStyle ? { fontWeight: elementStyle.includes('bold') ? 700 : 400, fontStyle: elementStyle.includes('italic') ? 'italic' : 'normal' } : {};
  const style: React.CSSProperties = {
    fontFamily: 'var(--script)',
    fontSize: 14,
    lineHeight: '1.7',
    color: nightModePreview
      ? (line.type === 'note' ? 'var(--page-night-note)' : 'var(--page-night-ink)')
      : (PRINT_COLORS[line.type] || 'var(--page-ink)'),
    fontWeight: (line.type === 'slug' || line.type === 'character') ? 700 : 400,
    textTransform: (line.type === 'slug' || line.type === 'character' || line.type === 'transition') ? 'uppercase' : 'none',
    marginBottom: 2,
    padding: '2px 0',
    whiteSpace: 'pre-wrap',
    // A line with no break in it (an address, a long word) wraps at the page's edge instead of running past it.
    overflowWrap: 'anywhere',
  };

  let displayContent = line.text;

  if (displayContent.includes('[[') && displayContent.includes(']]')) {
    style.color = nightModePreview ? 'var(--page-night-note)' : 'var(--page-note)';
    style.background = 'rgba(var(--warn-rgb), 0.1)';
    style.padding = '4px 8px';
    style.borderRadius = '4px';
    style.borderLeft = `2px solid ${nightModePreview ? 'var(--page-night-note)' : 'var(--page-note)'}`;
  }

  const contd = line.meta?.isContinued;

  if (line.type === 'slug') {
    return (
      <div data-preview-line={index} data-scene-number={sceneNumber} style={{ ...style, position: 'relative', fontWeight: 700, ...chosen, textTransform: 'uppercase', marginTop: index > 0 ? 24 : 0, marginBottom: 8, background: nightModePreview ? 'var(--page-night-wash)' : 'var(--page-wash)', padding: '4px 8px', borderRadius: 4 }}>
        {showSceneNumbers && !compact && sceneNumber != null && (
          <>
            <span style={{ position: 'absolute', left: -44, fontSize: 12, fontWeight: 400, color: nightModePreview ? 'var(--page-night-dim)' : 'var(--page-dim)' }}>{sceneNumber}</span>
            <span style={{ position: 'absolute', right: -44, fontSize: 12, fontWeight: 400, color: nightModePreview ? 'var(--page-night-dim)' : 'var(--page-dim)' }}>{sceneNumber}</span>
          </>
        )}
        {withoutNumber(displayContent)}
      </div>
    );
  }
  if (line.type === 'character') {
    const name = line.meta?.isDualDialogue ? displayContent.replace(/^\^/, '') : displayContent;
    return <div data-preview-line={index} style={{ ...style, marginLeft: compact ? '8ch' : '22ch', textTransform: 'uppercase', fontWeight: 600, ...chosen, marginTop: 16, marginBottom: 0 }}>{name}{contd ? " (CONT'D)" : ''}</div>;
  }
  if (line.type === 'dialogue') {
    return <div data-preview-line={index} style={{ ...style, marginLeft: compact ? '2ch' : '10ch', marginRight: compact ? '2ch' : '15ch', marginBottom: 12 }}>{displayContent}</div>;
  }
  if (line.type === 'parenthetical') {
    return <div data-preview-line={index} style={{ ...style, marginLeft: compact ? '5ch' : '16ch', marginRight: compact ? '3ch' : '20ch', fontStyle: 'italic', opacity: 0.6, ...chosen, marginBottom: 0 }}>{displayContent}</div>;
  }
  if (line.type === 'transition') {
    return <div data-preview-line={index} style={{ ...style, textAlign: 'right', fontWeight: 700, ...chosen, textTransform: 'uppercase', marginTop: 16, marginBottom: 16 }}>{displayContent}</div>;
  }
  if (line.type === 'note') {
    const clean = displayContent.replace(/^\[\[\s*/, '').replace(/\s*\]\]$/, '');
    return <div data-preview-line={index} style={{ ...style, color: nightModePreview ? 'var(--page-night-note)' : 'var(--page-note)', background: 'rgba(var(--warn-rgb), 0.08)', borderLeft: `2px solid ${nightModePreview ? 'var(--page-night-note)' : 'var(--page-note)'}`, padding: '4px 8px', borderRadius: 4, fontStyle: 'italic', opacity: 0.75 }}>{clean}</div>;
  }
  if (line.type === 'boneyard') {
    return <div data-preview-line={index} style={{ ...style, color: nightModePreview ? 'var(--page-night-dim)' : 'var(--page-dim)', opacity: 0.55, textDecoration: 'line-through' }}>{displayContent}</div>;
  }
  if (line.type === 'dual') {
    return null; // the caret is a marker, not content
  }
  if (line.type === 'pagebreak') {
    return <div data-preview-line={index} style={{ ...style, textAlign: 'center', color: nightModePreview ? 'var(--page-night-dim)' : 'var(--page-dim)', fontSize: 11, letterSpacing: 4, margin: '12px 0' }}>· · ·</div>;
  }
  if (line.type === 'centered') {
    const clean = displayContent.replace(/^>\s*/, '').replace(/\s*<$/, '');
    return <div data-preview-line={index} style={{ ...style, textAlign: 'center' }}>{clean}</div>;
  }
  if (line.type === 'section') {
    const clean = displayContent.replace(/^#{1,6}\s*/, '');
    return <div data-preview-line={index} style={{ ...style, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 2, marginTop: 16, marginBottom: 8, fontSize: 16 }}>{clean}</div>;
  }
  if (line.type === 'synopsis') {
    const clean = displayContent.replace(/^=\s*/, '');
    return <div data-preview-line={index} style={{ ...style, fontStyle: 'italic', opacity: 0.7 }}>{clean}</div>;
  }
  if (line.type === 'lyric') {
    const clean = displayContent.replace(/^~\s*/, '');
    return <div data-preview-line={index} style={{ ...style, fontStyle: 'italic', marginLeft: '10ch' }}>{clean}</div>;
  }

  return <div data-preview-line={index} style={style}>{displayContent || <span style={{ opacity: 0.2 }}>—</span>}</div>;
}
