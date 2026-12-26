'use client';

// Moving around the script: jump to a scene or a line (Write puts the caret there, Preview scrolls the page), and Alt + ← / →
// through the places a jump left behind. The page used to hold these as loose handlers; it hands this hook the script's text,
// the scene list and the two panes' refs and gets the handlers back.

import { useState, type RefObject } from 'react';
import { scenePositions as positionsOfScenes } from '@/lib/scriptos/sceneviews';
import { lineOffset } from '@/lib/scriptos/goto';
import { NO_HISTORY, remember as rememberJump, stepHistory, type HistoryState } from '@/lib/scriptos/history';
import { lineScrollTop } from '@/components/editor/WriteView';

type View = 'write' | 'preview' | 'board' | 'outline';

export interface EditorJumpsInput {
  content: string;
  /** The scene headings, in order (`positionsOfScenes` finds each in `content`). */
  scenesList: Parameters<typeof positionsOfScenes>[0];
  /** Each parsed scene's first line, for a jump from Preview. */
  parsedScenes: ReadonlyArray<{ startIndex: number }>;
  activeView: View;
  setActiveView: (view: View) => void;
  cursorLine: number;
  setCursorLine: (line: number) => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  highlightRef: RefObject<HTMLElement | null>;
}

export function useEditorJumps(input: EditorJumpsInput) {
  const { content, scenesList, parsedScenes, activeView, setActiveView, cursorLine, setCursorLine, textareaRef, highlightRef } = input;
  const [navHistory, setNavHistory] = useState<HistoryState>(NO_HISTORY);

  // Each scene's offset in the text, found on demand, because uppercasing and searching the whole script on every character typed
  // was S4's named remainder.
  const scenePositionsNow = () => positionsOfScenes(scenesList, content);

  /** A jump from Preview stays in Preview: scroll the page to the line. */
  const scrollPreviewToLine = (lineIndex: number) => {
    setCursorLine(lineIndex);
    requestAnimationFrame(() => {
      document.querySelector(`[data-preview-line="${lineIndex}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  };

  /** Where the caret was before a jump, for Alt + ← / →. */
  const rememberPlace = () => setNavHistory((h) => rememberJump(h, cursorLine));

  /** Scroll Write so a line sits three lines below the top, by the highlight layer's real layout. */
  const scrollWriteToLine = (lineIndex: number) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const lh = parseFloat(window.getComputedStyle(ta).lineHeight || '25.6') || 25.6;
    ta.scrollTop = lineScrollTop(highlightRef.current, lineIndex, lh) ?? Math.max(0, (lineIndex - 3) * lh);
    if (highlightRef.current) highlightRef.current.scrollTop = ta.scrollTop;
  };

  const jumpToScene = (sceneIndex: number, remember = true, focus = true) => {
    if (remember) rememberPlace();
    if (activeView === 'preview') {
      const line = parsedScenes[sceneIndex]?.startIndex;
      if (line != null) scrollPreviewToLine(line);
      return;
    }
    setActiveView('write');
    setTimeout(() => {
      const textarea = textareaRef.current;
      const idx = scenePositionsNow()[sceneIndex];
      if (!textarea || idx == null || idx < 0) return;
      // A linked pane's scene selection moves the caret and scrolls, but never steals the keyboard from the pane the person is working in.
      if (focus) textarea.focus();
      textarea.setSelectionRange(idx, idx);
      const lineIndex = content.substring(0, idx).split('\n').length - 1;
      setCursorLine(lineIndex);
      scrollWriteToLine(lineIndex);
    }, 60);
  };

  /** Put the caret on a line (a page jump lands on the page's first line). */
  const jumpToLine = (lineIndex: number, remember = true) => {
    if (remember) rememberPlace();
    if (activeView === 'preview') { scrollPreviewToLine(lineIndex); return; }
    setActiveView('write');
    setTimeout(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      const idx = lineOffset(content, lineIndex);
      textarea.focus();
      textarea.setSelectionRange(idx, idx);
      setCursorLine(lineIndex);
      scrollWriteToLine(lineIndex);
    }, 60);
  };

  /** Alt + ← / →: back or forward through the places jumps left behind. Returns false when there is nowhere to go. */
  const walkHistory = (direction: -1 | 1) => {
    const step = stepHistory(navHistory, cursorLine, direction);
    if (step.place == null) return false;
    setNavHistory(step.state);
    jumpToLine(step.place, false);
    return true;
  };

  return { scenePositionsNow, scrollWriteToLine, jumpToScene, jumpToLine, walkHistory };
}

