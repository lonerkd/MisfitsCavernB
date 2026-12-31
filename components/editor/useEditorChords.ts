'use client';

// The editor's keyboard chords (lib/os/chords.ts): save, find, focus, go-to, scene steps and the editor's
// own undo/redo; Escape puts the topmost chrome away; Alt+arrows walk the jump history while writing.
// Bound once per callback set; the steppers arrive as effect events so they read current stacks.

import { useEffect, useEffectEvent, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { matchChord } from '@/lib/os/chords';

export function useEditorChords(p: {
  handleSave: () => void;
  setShowFindReplace: Dispatch<SetStateAction<boolean>>;
  setFocusMode: Dispatch<SetStateAction<boolean>>;
  setShowGoToScene: Dispatch<SetStateAction<boolean>>;
  setShowFormatMenu: Dispatch<SetStateAction<boolean>>;
  showFindReplace: boolean;
  showFormatMenu: boolean;
  showGoToScene: boolean;
  focusMode: boolean;
  undo: () => void;
  redo: () => void;
  stepScenes: (direction: -1 | 1) => void;
  walkPlaces: (direction: -1 | 1) => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}) {
  const { handleSave, setShowFindReplace, setFocusMode, setShowGoToScene, setShowFormatMenu, showFindReplace, showFormatMenu, showGoToScene, focusMode, undo, redo, stepScenes, walkPlaces, textareaRef } = p;
  const stepToScene = useEffectEvent((direction: -1 | 1) => stepScenes(direction));
  const walkHistory = useEffectEvent((direction: -1 | 1) => walkPlaces(direction));

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ctrl/⌘ chords come from the suite's table (`lib/os/chords.ts`); the global ones (search, split, help) are handled by the shell.
      const chord = matchChord(e, 'editor')?.id;
      if (chord === 'editor.save') { e.preventDefault(); handleSave(); }
      else if (chord === 'editor.find') { e.preventDefault(); setShowFindReplace(prev => !prev); }
      else if (chord === 'editor.focus') { e.preventDefault(); setFocusMode(prev => !prev); }
      else if (chord === 'editor.goto') { e.preventDefault(); setShowGoToScene(prev => !prev); }
      else if (chord === 'editor.next-scene') { e.preventDefault(); stepToScene(1); }
      else if (chord === 'editor.prev-scene') { e.preventDefault(); stepToScene(-1); }
      else if (document.activeElement === textareaRef.current && (chord === 'undo' || chord === 'redo' || chord === 'redo-y')) {
        e.preventDefault();
        if (chord === 'undo') undo(); else redo();
      }
      if (e.key === 'Escape') {
        if (focusMode) setFocusMode(false);
        if (showFindReplace) setShowFindReplace(false);
        if (showFormatMenu) setShowFormatMenu(false);
        if (showGoToScene) setShowGoToScene(false);
      }
      // Alt + ← / → walk back and forward through the places the editor jumped
      // from; Ctrl/⌘ + ↓ / ↑ step scene by scene (see `stepToScene` below).
      // Our jump history leads; a list (the scene nav, the board) that has the
      // focus or the pointer keeps its own Alt + ↑/↓ reordering below.
      if (e.altKey && !e.ctrlKey && !e.metaKey && document.activeElement === textareaRef.current && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        walkHistory(e.key === 'ArrowLeft' ? -1 : 1);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleSave, focusMode, showFindReplace, setShowFindReplace, showFormatMenu, setShowFormatMenu, showGoToScene, setShowGoToScene, setFocusMode, undo, redo, textareaRef]);
}
