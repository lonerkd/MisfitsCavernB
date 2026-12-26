'use client';

// Editing the script's elements from the keyboard and the phone's tool strip: place the caret after an edit, insert or set an
// element, expand a stash snippet's `;word`, cycle the line's element (Tab), toggle dual dialogue and normalize the formatting.
// The text stays in the page; this takes it and its setter, and hands back the actions.

import { useCallback, type MutableRefObject, type RefObject } from 'react';
import { toggleDualCaret } from '@/lib/scriptos/dual';
import { expandSnippet } from '@/lib/scriptos/snippets';
import { insertSnippet, startElement, cycleLine, setLineType } from '@/lib/scriptos/typing';
import { canonicalizeFountain } from '@/lib/scriptos/fountain-export';
import type { StripElement } from './PhoneToolStrip';
import { TAB_TYPE_CYCLE, transformLineForType } from './editorPageParts';

type Toast = (message: string, kind?: 'success' | 'error' | 'info') => void;

export function useElementEditing({ textareaRef, caretAfterEditRef, content, setContent, setCursorLine, lines, stashRows, scriptTitle, sceneHeading, stopUndoCapturing, toast }: {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  caretAfterEditRef: MutableRefObject<number | null>;
  content: string;
  setContent: (next: string | ((prev: string) => string)) => void;
  setCursorLine: (line: number) => void;
  lines: { type: string }[];
  stashRows: Parameters<typeof expandSnippet>[2];
  scriptTitle: string | undefined;
  sceneHeading: string | undefined;
  stopUndoCapturing: () => void;
  toast: Toast;
}) {
  const handleNormalize = useCallback(() => {
    if (!content.trim()) { toast('Nothing to format yet.', 'info'); return; }
    const normalized = canonicalizeFountain(content);
    if (normalized === content) { toast('Already in canonical Fountain form.', 'info'); return; }
    // Committed history entry so Normalize is a single click away from undo.
    stopUndoCapturing();
    setContent(normalized);
    toast('Formatting normalized to canonical Fountain.', 'success');
  }, [content, toast, stopUndoCapturing, setContent]);

  const toggleDualDialogue = useCallback(() => {
    const editor = textareaRef.current;
    if (!editor) return;
    const toggled = toggleDualCaret(content, editor.selectionStart);
    if (!toggled) { toast('Put the cursor on a character name to toggle dual dialogue', 'info'); return; }
    setContent(toggled.next);
    toast(toggled.added ? 'Marked as dual dialogue (^)' : 'Dual dialogue removed', 'success');
  }, [content, toast, textareaRef, setContent]);

  // Where the caret goes after an edit: the textarea is controlled, so set it once React has rendered.
  const placeCaret = (editor: HTMLTextAreaElement, caret: number) => {
    // Applied as soon as the new text is on screen (see the layout effect on `content`). If the text turns out to be
    // unchanged there is no new text to wait for, so the timer places it instead.
    caretAfterEditRef.current = caret;
    setTimeout(() => {
      if (caretAfterEditRef.current === null) return;
      caretAfterEditRef.current = null;
      editor.focus();
      editor.setSelectionRange(caret, caret);
      setCursorLine(editor.value.substring(0, caret).split('\n').length - 1);
    }, 0);
  };

  const insertElement = (type: string) => {
    const editor = textareaRef.current;
    if (!editor) return;
    const edit = insertSnippet(content, editor.selectionStart, editor.selectionEnd, type);
    setContent(edit.next);
    placeCaret(editor, edit.caret);
  };

  // The phone strip's element words: make the caret's line that element; on an empty line, start one there.
  const setElement = (type: StripElement) => {
    const editor = textareaRef.current;
    if (!editor) return;
    const edit = setLineType(content, editor.selectionStart, type, transformLineForType);
    if (edit === 'empty') {
      const start = startElement(content, editor.selectionStart, editor.selectionEnd, type === 'slug' ? 'scene' : type);
      setContent(start.next);
      placeCaret(editor, start.caret);
      return;
    }
    setContent(edit.next);
    placeCaret(editor, edit.caret);
  };

  // A stash snippet's trigger (`;word`) ending at the caret: the snippet takes its place as one undo step. False when the
  // word before the caret names no snippet.
  const expandAt = (editor: HTMLTextAreaElement, text: string, caret: number) => {
    const edit = expandSnippet(text, caret, stashRows, { title: scriptTitle, scene: sceneHeading });
    if (!edit) return false;
    stopUndoCapturing();
    setContent(edit.next);
    placeCaret(editor, edit.caret);
    // Close the step again once the expansion has reached the shared text, so typing that follows is its own undo.
    setTimeout(stopUndoCapturing, 0);
    return true;
  };

  // Tab on a desk keyboard; a button on the phone's tool strip (a phone keyboard has no Tab).
  const cycleElement = (reverse: boolean) => {
    const editor = textareaRef.current;
    if (!editor) return;
    const cursor = editor.selectionStart;
    // The phone's Tab button expands a `;word` trigger too, as the desk Tab does.
    if (!reverse && cursor === editor.selectionEnd && expandAt(editor, content, cursor)) return;
    const lineIdx = content.substring(0, content.lastIndexOf('\n', cursor - 1) + 1).split('\n').length - 1;
    const edit = cycleLine(content, cursor, lines[lineIdx]?.type as never, reverse, TAB_TYPE_CYCLE, transformLineForType);
    if (edit === 'empty') { insertElement('scene'); return; }
    setContent(edit.next);
    placeCaret(editor, edit.caret);
  };

  return { handleNormalize, toggleDualDialogue, placeCaret, insertElement, setElement, expandAt, cycleElement };
}
