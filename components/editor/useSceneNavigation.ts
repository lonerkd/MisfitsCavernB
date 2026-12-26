'use client';

// Moving around the script: jump to a scene or a line (in Preview by scrolling the page, in Write by placing the caret and
// scrolling the textarea), remember where the caret was before a jump, step scene by scene, and walk back and forward through
// the places the editor jumped from (Alt + ← / →). The keyboard chord handler stays in the page and calls the two steppers.

import { useState, type RefObject } from 'react';
import { scenePositions as positionsOfScenes, stepScene } from '@/lib/scriptos/sceneviews';
import { lineOffset } from '@/lib/scriptos/goto';
import { NO_HISTORY, remember as rememberJump, stepHistory, type HistoryState } from '@/lib/scriptos/history';
import { lineScrollTop } from './WriteView';

type SceneHeadings = Parameters<typeof positionsOfScenes>[0];

export function useSceneNavigation({ textareaRef, highlightRef, content, scenesList, parsedScenes, currentSceneIdx, cursorLine, setCursorLine, activeView, setActiveView }: {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  highlightRef: RefObject<HTMLDivElement | null>;
  content: string;
  scenesList: SceneHeadings;
  parsedScenes: { startIndex: number }[];
  currentSceneIdx: number;
  cursorLine: number;
  setCursorLine: (line: number) => void;
  activeView: 'write' | 'preview' | 'board' | 'outline';
  setActiveView: (view: 'write' | 'preview' | 'board' | 'outline') => void;
}) {
  const [navHistory, setNavHistory] = useState<HistoryState>(NO_HISTORY);

  // Heading offsets are computed at jump/reorder time, not per keystroke: uppercasing and searching the whole script on every
  // character typed was S4's named remainder.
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

  // Scene stepping and history walking; the page wraps these in effect events so its chord handler is bound once.
  const stepToScene = ((direction: -1 | 1) => {
    const next = stepScene(currentSceneIdx, scenesList.length, direction);
    if (next !== null) jumpToScene(next);
  });
  const walkHistory = ((direction: -1 | 1) => {
    const step = stepHistory(navHistory, cursorLine, direction);
    if (step.place == null) return;
    setNavHistory(step.state);
    jumpToLine(step.place, false);
  });

  return { scenePositionsNow, scrollWriteToLine, jumpToScene, jumpToLine, stepToScene, walkHistory };
}
