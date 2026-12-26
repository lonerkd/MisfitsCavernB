'use client';

// Moving around the script (BACKLOG 3.92, out of app/(suite)/editor/page.tsx): jump to a scene or a line in the view the writer is in
// (Preview scrolls, any other view opens Write with the caret on the line, three lines below the top), and the jump history that
// Alt + ← / → walks. Heading offsets are computed at jump time, not per keystroke.

import { useState, type RefObject } from 'react';
import type { ScriptLine } from '@/lib/scriptos/types';
import { scenePositions as positionsOfScenes } from '@/lib/scriptos/sceneviews';
import { lineOffset } from '@/lib/scriptos/goto';
import { NO_HISTORY, remember as rememberJump, stepHistory, type HistoryState } from '@/lib/scriptos/history';
import { lineScrollTop } from '@/components/editor/WriteView';

export type EditorView = 'write' | 'preview' | 'board' | 'outline';

export interface ScriptNavigationInput {
  content: string;
  /** Where each parsed scene starts, for Preview. */
  parsedScenes: readonly { startIndex: number }[];
  /** The scene headings, for the caret offsets in Write. */
  scenesList: readonly ScriptLine[];
  cursorLine: number;
  setCursorLine: (line: number) => void;
  activeView: EditorView;
  setActiveView: (view: EditorView) => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  highlightRef: RefObject<HTMLDivElement | null>;
}

export function useScriptNavigation({ content, parsedScenes, scenesList, cursorLine, setCursorLine, activeView, setActiveView, textareaRef, highlightRef }: ScriptNavigationInput) {
  const [navHistory, setNavHistory] = useState<HistoryState>(NO_HISTORY);

  const scenePositionsNow = () => positionsOfScenes([...scenesList], content);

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

  /** One step back (-1) or forward (1) through the places the editor jumped from. */
  const walkHistory = (direction: -1 | 1) => {
    const step = stepHistory(navHistory, cursorLine, direction);
    if (step.place == null) return;
    setNavHistory(step.state);
    jumpToLine(step.place, false);
  };

  return { jumpToScene, jumpToLine, scrollWriteToLine, scenePositionsNow, walkHistory };
}
