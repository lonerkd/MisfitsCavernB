'use client';

// What the address and the split-screen pane ask of the editor: the other pane follows the caret's scene; `?scene=` (and
// `&read=1`), `?line=`, `?panel=` and `?note=` put the caret, open a rail section or open a cut note once the script is up; the
// Studio pane can open a script or a scene here. Each address parameter is read once, on first load.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { postToSplit, useSplitMessages } from '@/lib/split/pane';
import type { RightPanelTab } from './EditorSidePanels';

export function useEditorAddress({ addressParams, currentScriptId, sceneIds, currentSceneIdx, parsedScenes, lineCount, jumpToScene, jumpToLine, openScriptFromSplit, setRightPanel, isMobile, setSheet, setShowRightSidebar, startTableRead }: {
  addressParams: { get(name: string): string | null };
  currentScriptId: string | undefined;
  sceneIds: (string | null)[];
  currentSceneIdx: number;
  parsedScenes: { startIndex: number }[];
  lineCount: number;
  jumpToScene: (sceneIndex: number, remember?: boolean, focus?: boolean) => void;
  jumpToLine: (lineIndex: number, remember?: boolean) => void;
  openScriptFromSplit: (scriptId: string) => Promise<unknown> | void;
  setRightPanel: (tab: RightPanelTab) => void;
  isMobile: boolean;
  setSheet: (sheet: 'tools' | null) => void;
  setShowRightSidebar: (open: boolean) => void;
  startTableRead: (from: number) => void;
}) {
  // ── Split screen: the other pane follows the caret's scene; the Studio can
  // send the script to a scene (in a split, or by ?scene=<id> on the URL).
  useEffect(() => {
    const scriptId = currentScriptId;
    if (!scriptId) return;
    const t = setTimeout(() => postToSplit({ type: 'scene', scriptId, sceneId: sceneIds[currentSceneIdx] ?? null }), 250);
    return () => clearTimeout(t);
  }, [currentScriptId, currentSceneIdx, sceneIds]);
  const jumpRef = useRef(jumpToScene);
  const jumpLineRef = useRef(jumpToLine);
  useLayoutEffect(() => { jumpRef.current = jumpToScene; jumpLineRef.current = jumpToLine; });

  // A cut note to open once its line is placed (?note=, or from the Studio pane).
  const [pendingNote, setPendingNote] = useState<string | null>(() => addressParams.get('note'));
  useSplitMessages((msg) => {
    // The Studio pane picked another script: open it here too.
    if (msg.type === 'open-script') {
      if (msg.scriptId !== currentScriptId) void openScriptFromSplit(msg.scriptId);
      return;
    }
    if (msg.type !== 'open-scene' || msg.scriptId !== currentScriptId) return;
    const idx = sceneIds.indexOf(msg.sceneId);
    // A selection (focus: false) whose scene the caret is already in moves
    // nothing; an explicit "Open in script" still jumps and focuses.
    if (idx >= 0 && !(msg.focus === false && idx === currentSceneIdx)) {
      jumpRef.current(idx, true, msg.focus !== false);
    }
    if (msg.noteId) setPendingNote(msg.noteId);
  });
  // `?panel=script` (a milestone's "Build a character" points at the character numbers, now in Analytics' Who speaks) opens that section of the rail, Analytics open,
  // once the script is up, in the sheet on a phone and in the side rail on a desk.
  const [initialPanel] = useState<RightPanelTab | null>(() => {
    const want = addressParams.get('panel');
    return want === 'scene' || want === 'audio' || want === 'script' || want === 'notes' ? want : null;
  });
  const panelParam = useRef<RightPanelTab | null>(initialPanel);
  useEffect(() => {
    const want = panelParam.current;
    if (!want || !currentScriptId) return;
    panelParam.current = null;
    setRightPanel(want);
    if (isMobile) setSheet('tools'); else setShowRightSidebar(true);
  }, [currentScriptId, isMobile, setRightPanel, setSheet, setShowRightSidebar]);
  const sceneParam = useRef<string | null>(addressParams.get('scene'));
  // `&read=1` (Sound's "Read from here"): read aloud from that scene. A reload has had no click, so the browser would not speak.
  const readParam = useRef(addressParams.get('read') === '1');
  const readRef = useRef(startTableRead);
  useLayoutEffect(() => { readRef.current = startTableRead; });
  useEffect(() => {
    const want = sceneParam.current;
    if (!want || !currentScriptId) return;
    const idx = sceneIds.indexOf(want);
    if (idx < 0) return;
    sceneParam.current = null;
    jumpRef.current(idx);
    const from = parsedScenes[idx]?.startIndex;
    if (readParam.current && from != null && navigator.userActivation?.hasBeenActive !== false) readRef.current(from);
    readParam.current = false;
  }, [currentScriptId, sceneIds, parsedScenes]);

  // `?line=N` (a character warning in the Studio): put the caret on that line once the script is read.
  const lineParam = useRef<number | null>(/^\d+$/.test(addressParams.get('line') ?? '') ? Number(addressParams.get('line')) : null);
  useEffect(() => {
    const want = lineParam.current;
    if (want === null || !currentScriptId || lineCount === 0) return;
    lineParam.current = null;
    jumpLineRef.current(Math.min(want, lineCount - 1), false);
  }, [currentScriptId, lineCount]);

  return { pendingNote, setPendingNote, initialPanel };
}
