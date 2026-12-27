'use client';

// What sits beside the script's lines: the cut notes pinned to them (and opening one from the Studio pane or `?note=`), the left
// margin's story time, shoot day and cost, and the cue card for the character the caret is on. Read-only derivations plus the cut
// note the person has open; the text, the caret and the film-graph reads stay in the page.

import { useCallback, useEffect, useEffectEvent, useMemo, useState, type MutableRefObject, type RefObject } from 'react';
import { useLineCutNotes } from './useLineCutNotes';
import type { useEditorScenes } from './useEditorScenes';
import { placeLineNotes } from '@/lib/studio/cutlines';
import { sceneGutter } from '@/lib/film/gutter';
import { costByScene } from '@/lib/breakdown';
import { cueCard } from '@/lib/film/cue';
import { cueName } from '@/lib/film/sides';
import type { LineCutNote } from '@/lib/studio';

export function useEditorMargins(p: {
  currentScript: { project_id?: string | null } | null;
  sessionUser: { id?: string } | null | undefined;
  parsedScenes: Parameters<typeof sceneGutter>[0];
  sceneIndex: { rows: ReturnType<typeof useEditorScenes>['rows'] };
  lines: { type: string; text: string }[];
  shootDays: { rows: { shoot_date?: string | null; day_number: number }[] };
  projectCharacters: { rows: { id: string; name: string }[] };
  sceneStates: { rows: NonNullable<Parameters<typeof cueCard>[0]['states']> };
  castings: Record<string, { username?: string } | undefined>;
  charStats: (NonNullable<Parameters<typeof cueCard>[0]['stats']> & { name: string })[];
  currentSceneIdx: number;
  cursorLine: number;
  bd: { state: { tags: { rows: Parameters<typeof costByScene>[1] }; elements: { rows: Parameters<typeof costByScene>[2] }; categories: { rows: Parameters<typeof costByScene>[3] } } };
  sceneIds: (string | null)[];
  content: string;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  toastRef: MutableRefObject<(message: string, kind?: 'success' | 'error' | 'info') => void>;
  pendingNote: string | null;
  setPendingNote: (id: string | null) => void;
  setActiveView: (view: 'write' | 'preview' | 'board' | 'outline') => void;
  setCursorLine: (line: number) => void;
  scrollWriteToLine: (line: number) => void;
  jumpToLine: (lineIndex: number, remember?: boolean) => void;
  setBibleAt: (name: string) => void;
  setShowCharBible: (open: boolean) => void;
}) {
  const { currentScript, sessionUser, parsedScenes, sceneIndex, lines, shootDays, projectCharacters, sceneStates, castings, charStats, currentSceneIdx,
    cursorLine, bd, sceneIds, content, textareaRef, toastRef, pendingNote, setPendingNote, setActiveView, setCursorLine, scrollWriteToLine, jumpToLine,
    setBibleAt, setShowCharBible } = p;

  // Cut notes (Studio › Post) pinned to lines, shown in the margin.
  const lineCutNotes = useLineCutNotes(currentScript?.project_id ?? null);
  const cutNotesByLine = useMemo(
    () => placeLineNotes(lineCutNotes.notes, parsedScenes.map((sc, i) => ({ id: sceneIndex.rows[i]?.id ?? null, start: sc.startIndex })), lines.map((l) => l.text)),
    [lineCutNotes.notes, parsedScenes, sceneIndex.rows, lines],
  );
  // When in the story each scene is, and its shoot day: the left margin.
  const datedDays = useMemo(() => new Set(shootDays.rows.filter((d) => d.shoot_date).map((d) => d.day_number)), [shootDays.rows]);
  // The character whose cue the caret is on: who plays them, their look in this scene.
  const nameToId = useMemo(() => {
    const map = new Map<string, string>();
    for (const char of projectCharacters.rows) {
      map.set(char.name.toUpperCase(), char.id);
    }
    return map;
  }, [projectCharacters.rows]);
  const cue = useMemo(() => {
    const l = lines[cursorLine];
    if (!l || l.type !== 'character') return { card: null, line: cursorLine };
    const name = cueName(l.text);
    return {
      line: cursorLine,
      card: cueCard({
        cue: l.text, sceneId: sceneIndex.rows[currentSceneIdx]?.id ?? null, actor: castings[name]?.username,
        stats: charStats.find((cs) => cs.name.toUpperCase() === name), characters: projectCharacters.rows, states: sceneStates.rows,
      }),
    };
  }, [lines, cursorLine, sceneIndex.rows, currentSceneIdx, castings, charStats, projectCharacters.rows, sceneStates.rows]);
  const cueVerbs = {
    onOpenBible: (name: string) => { setBibleAt(name); setShowCharBible(true); },
    onFirstLine: (name: string) => {
      const cueIdx = lines.findIndex((l) => l.type === 'character' && cueName(l.text) === name);
      if (cueIdx < 0) return;
      const spoken = lines.findIndex((l, i) => i > cueIdx && l.type === 'dialogue');
      jumpToLine(spoken >= 0 ? spoken : cueIdx);
    },
  };
  // What each scene's tagged elements cost, in the margin beside its story time (the breakdown's prices, read only).
  const sceneCosts = useMemo(() => {
    const ids = sceneIds.filter((x): x is string => !!x);
    const byScene = costByScene(ids, bd.state.tags.rows, bd.state.elements.rows, bd.state.categories.rows);
    return sceneIds.map((id) => (id ? byScene.get(id)?.amount ?? null : null));
  }, [sceneIds, bd.state.tags.rows, bd.state.elements.rows, bd.state.categories.rows]);
  const gutter = useMemo(() => sceneGutter(parsedScenes, sceneIndex.rows, datedDays, sceneCosts), [parsedScenes, sceneIndex.rows, datedDays, sceneCosts]);
  const [cutNoteLine, setCutNoteLine] = useState<number | null>(null);
  const { setResolved: setCutNoteResolved } = lineCutNotes;
  const cutNoteUserId = sessionUser?.id;
  const resolveCutNote = useCallback(async (note: LineCutNote, resolved: boolean) => {
    if (!cutNoteUserId) return;
    try { await setCutNoteResolved(note, cutNoteUserId, resolved); }
    catch (e) { toastRef.current(e instanceof Error ? e.message : 'Could not update the note', 'error'); }
  }, [cutNoteUserId, setCutNoteResolved, toastRef]);
  // "In script" on a cut note (?note=, or from the Studio pane): go to its line and open it.
  const pendingNoteLine = useMemo(() => {
    if (!pendingNote) return null;
    const hit = [...cutNotesByLine.entries()].find(([, placed]) => placed.some((p) => p.note.id === pendingNote));
    return hit ? hit[0] : null;
  }, [pendingNote, cutNotesByLine]);
  const [jumpLine, setJumpLine] = useState<number | null>(null);
  if (pendingNoteLine != null) {
    setPendingNote(null);
    setActiveView('write');
    setJumpLine(pendingNoteLine);
  }
  const jumpToNoteLine = useEffectEvent((line: number) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const at = content.split('\n').slice(0, line).reduce((n, l) => n + l.length + 1, 0);
    ta.focus();
    ta.setSelectionRange(at, at);
    setCursorLine(line);
    scrollWriteToLine(line);
    setCutNoteLine(line);
  });
  useEffect(() => {
    if (jumpLine == null) return;
    // Once the write view is on screen.
    const t = window.setTimeout(() => { setJumpLine(null); jumpToNoteLine(jumpLine); }, 120);
    return () => window.clearTimeout(t);
  }, [jumpLine]);

  return { nameToId, cutNotesByLine, cutNoteLine, setCutNoteLine, resolveCutNote, cue, cueVerbs, gutter };
}
