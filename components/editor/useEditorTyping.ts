'use client';

// Typing in the Write view: the suggestion list (characters, places, transitions, stash triggers), accepting a suggestion, the
// textarea's key handler (Tab, Enter in a heading, parentheses, Alt + S / U / L / D, several carets), its change handler (words
// counted, the blank line before a heading, the caret broadcast), the copy editor's change handler and the several-caret hooks
// (offer after an edit, Tab). The text and the completion state stay in the page; this takes them and hands back the handlers.

import { useEffect, useLayoutEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { typedWords, type useWritingLoop } from '@/lib/writing';
import type { useSprint } from './WritingLoop';
import { blankBeforeHeading } from '@/lib/scriptos/headingBlank';
import { caretCoords } from './caretCoords';
import { acceptEach, cycleEach, expandEach, type Range } from '@/lib/scriptos/multicursor';
import { expansionAt, triggerSuggestions } from '@/lib/scriptos/snippets';
import { insertSnippet, acceptCompletion, wrapInParens, enterInHeading, suggestionsAt } from '@/lib/scriptos/typing';
import { applySelectionAction, type SelectionAction } from '@/lib/scriptos/selection';
import { EDITOR_COMMAND_EVENT } from '@/lib/scriptos/editor-commands';
import { addToStash, type useScriptStash } from '@/lib/scriptos/stash';
import { sceneAtCaret } from '@/lib/scriptos/sceneviews';
import { TAB_TYPE_CYCLE, TRANSITIONS, transformLineForType } from './editorPageParts';
import type { useMultiCursor } from './useMultiCursor';
import type { useScriptReading } from './useScriptReading';

type Toast = (message: string, kind?: 'success' | 'error' | 'info') => void;
type Reading = ReturnType<typeof useScriptReading>;

export function useEditorTyping(p: {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  tabLeavesScriptRef: MutableRefObject<boolean>;
  multi: ReturnType<typeof useMultiCursor>;
  multiSuggestRef: MutableRefObject<(text: string | null, caret: number) => void>;
  multiTabRef: MutableRefObject<(text: string, ranges: Range[], reverse: boolean) => { text: string; ranges: Range[] } | null>;
  content: string;
  setContent: (next: string | ((prev: string) => string)) => void;
  lines: Reading['lines'];
  scenesList: Reading['lines'];
  stash: ReturnType<typeof useScriptStash>;
  currentScript: { id: string; title?: string } | null;
  showAutocomplete: boolean;
  setShowAutocomplete: (v: boolean) => void;
  autocompleteItems: string[];
  setAutocompleteItems: (v: string[]) => void;
  autocompleteIdx: number;
  setAutocompleteIdx: (v: number | ((i: number) => number)) => void;
  completionRange: { start: number; end: number };
  setCompletionRange: (v: { start: number; end: number }) => void;
  setCursorPos: (v: { top: number; left: number }) => void;
  setCursorLine: (line: number) => void;
  placeCaret: (editor: HTMLTextAreaElement, caret: number) => void;
  expandAt: (editor: HTMLTextAreaElement, text: string, caret: number) => boolean;
  cycleElement: (reverse: boolean) => void;
  stopUndoCapturing: () => void;
  broadcastCursor: (caret: number) => void;
  writing: ReturnType<typeof useWritingLoop>;
  sprint: ReturnType<typeof useSprint>;
  toast: Toast;
}) {
  const { textareaRef, tabLeavesScriptRef, multi, multiSuggestRef, multiTabRef, content, setContent, lines, scenesList, stash, currentScript,
    showAutocomplete, setShowAutocomplete, autocompleteItems, setAutocompleteItems, autocompleteIdx, setAutocompleteIdx, completionRange,
    setCompletionRange, setCursorPos, setCursorLine, placeCaret, expandAt, cycleElement, stopUndoCapturing, broadcastCursor, writing, sprint, toast } = p;

  const acceptAutocomplete = (item: string) => {
    const editor = textareaRef.current;
    if (!editor) return;
    // Several carets: each takes the suggestion where it is on offer.
    if (multi.active) {
      let out = acceptEach(content, multi.ranges, item, suggestFor);
      // A trigger picked from the list expands at once at every caret, as it does for one.
      if (item.startsWith(';')) out = expandEach(out.text, out.ranges, expansionFor);
      multi.apply(out.text, out.ranges);
      setShowAutocomplete(false);
      return;
    }
    const edit = acceptCompletion(content, completionRange, item);
    // A trigger picked from the list expands at once, however much of its word was typed.
    if (item.startsWith(';') && expandAt(editor, edit.next, completionRange.start + item.length)) { setShowAutocomplete(false); return; }
    setContent(edit.next);
    setShowAutocomplete(false);
    placeCaret(editor, edit.caret);
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // With several carets the keys are theirs, except the ones the open suggestion list uses.
    const listKey = showAutocomplete && autocompleteItems.length > 0 && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key);
    if ((multi.active || !showAutocomplete) && !listKey && multi.onKeyDown(e)) return;
    if (e.key === 'Tab' && tabLeavesScriptRef.current) { tabLeavesScriptRef.current = false; return; }
    tabLeavesScriptRef.current = e.key === 'Escape' && !showAutocomplete;
    if (showAutocomplete && autocompleteItems.length > 0) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setAutocompleteIdx(i => (i + 1) % autocompleteItems.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setAutocompleteIdx(i => (i - 1 + autocompleteItems.length) % autocompleteItems.length); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); acceptAutocomplete(autocompleteItems[autocompleteIdx]); return; }
      if (e.key === 'Escape') { e.preventDefault(); setShowAutocomplete(false); return; }
    }

    const editor = textareaRef.current;
    if (e.key === '(' && editor) {
      e.preventDefault();
      const edit = wrapInParens(content, editor.selectionStart, editor.selectionEnd);
      setContent(edit.next);
      placeCaret(editor, edit.caret);
      return;
    }

    // Alt + S stashes the selected words beside the script — the side panel's
    // "+ Add Selected", from the keyboard.
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyS' && editor) {
      e.preventDefault();
      const selected = content.slice(editor.selectionStart, editor.selectionEnd);
      if (!selected.trim()) { toast('Select the words to stash', 'info'); return; }
      if (!currentScript?.id) { toast('Save the script first, then stash from it.', 'error'); return; }
      addToStash(currentScript.id, selected)
        .then((row) => { stash.upsertLocal(row); toast('Added to the stash', 'success'); })
        .catch((err: Error) => toast(err.message || 'Could not stash that', 'error'));
      return;
    }

    // Quick actions on a selection: Alt + U / L change its case, Alt + D
    // duplicates the line (or every line the selection covers).
    if (e.altKey && !e.ctrlKey && !e.metaKey && editor && (e.code === 'KeyU' || e.code === 'KeyL' || e.code === 'KeyD')) {
      const action = e.code === 'KeyU' ? 'upper' : e.code === 'KeyL' ? 'lower' : 'duplicate-line';
      const edit = applySelectionAction(content, editor.selectionStart, editor.selectionEnd, action);
      if (edit) {
        e.preventDefault();
        stopUndoCapturing();
        setContent(edit.next);
        const { start, end } = edit;
        setTimeout(() => {
          const ta = textareaRef.current;
          if (!ta) return;
          ta.focus();
          ta.setSelectionRange(start, end);
        }, 0);
        return;
      }
      if (action !== 'duplicate-line') {
        e.preventDefault();
        toast('Select the text to change its case', 'info');
      }
    }

    if (e.key === 'Enter' && !e.shiftKey && editor && editor.selectionStart === editor.selectionEnd) {
      const edit = enterInHeading(content, editor.selectionStart);
      if (edit) {
        e.preventDefault();
        setContent(edit.next);
        placeCaret(editor, edit.caret);
        return;
      }
    }

    // A stash snippet's trigger (`;word`) right before the caret: Tab puts the snippet there.
    if (e.key === 'Tab' && !e.shiftKey && editor && editor.selectionStart === editor.selectionEnd && expandAt(editor, content, editor.selectionStart)) {
      e.preventDefault();
      return;
    }

    if (e.key === 'Tab') { e.preventDefault(); cycleElement(e.shiftKey); }
  };

  /** What the suggestion list offers with the caret here: a stash trigger, a place, a character or a transition. */
  const suggestFor = (val: string, caretAt: number) => triggerSuggestions(val, caretAt, stash.rows) ?? suggestionsAt(val, caretAt, {
    slugs: lines.filter(l => l.type === 'slug').map(l => l.text),
    characters: [...new Set(lines.filter(l => l.type === 'character').map(l => l.text.trim()))],
    transitions: TRANSITIONS,
  });
  useLayoutEffect(() => {
    multiSuggestRef.current = (text, caret) => {
      const found = text === null ? null : suggestFor(text, caret);
      if (!found) { setShowAutocomplete(false); return; }
      setAutocompleteItems(found.items);
      setAutocompleteIdx(0);
      setCompletionRange({ start: found.start, end: found.end });
      // The new text reaches the box a frame later; the menu sits under the caret of the box's own range.
      requestAnimationFrame(() => { const ta = textareaRef.current; if (ta) setCursorPos(caretCoords(ta, found.end)); });
      setShowAutocomplete(true);
    };
  });

  const handleEditorChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const gap = blankBeforeHeading(content, e.target.value, e.target.selectionStart);
    const val = gap ? gap.next : e.target.value;
    const caretAt = gap ? gap.caret : e.target.selectionStart;
    const typed = typedWords(content, val);
    if (typed) { writing.add(typed); sprint.onType(typed); }
    setContent(val);
    if (gap) placeCaret(e.target, gap.caret);
    setCursorLine(val.substring(0, caretAt).split('\n').length - 1);
    broadcastCursor(caretAt);

    const ta = e.target;
    const found = suggestFor(val, caretAt);
    if (found) {
      setAutocompleteItems(found.items);
      setAutocompleteIdx(0);
      setCompletionRange({ start: found.start, end: found.end });
      setCursorPos(caretCoords(ta, found.end));
      setShowAutocomplete(true);
    } else {
      setShowAutocomplete(false);
    }
  };

  // The copy editor hands over whole text, with no textarea behind it — so no
  // autocomplete and no caret to place.
  const handleCopyChange = (val: string) => {
    const typed = typedWords(content, val);
    if (typed) { writing.add(typed); sprint.onType(typed); }
    setContent(val); // the sync layer turns this into a tracked local edit (undo included)
    setShowAutocomplete(false);
  };

  /** The stash snippet a `;trigger` before this caret expands to; its macros read the scene this caret is in. */
  const expansionFor = (text: string, caret: number) => {
    const lineIdx = text.slice(0, caret).split('\n').length - 1;
    return expansionAt(text, caret, stash.rows, { title: currentScript?.title, scene: scenesList[sceneAtCaret(lines, scenesList, lineIdx)]?.text });
  };
  useLayoutEffect(() => {
    // Tab with several carets: a trigger before any caret expands (those carets only); otherwise every caret's line takes the next element.
    multiTabRef.current = (text, ranges, reverse) => {
      const expanded = reverse ? null : expandEach(text, ranges, expansionFor);
      if (expanded && expanded.text !== text) return expanded;
      // An empty line starts a scene, as one caret's Tab does.
      const fresh = insertSnippet('', 0, 0, 'scene');
      return cycleEach(text, ranges, (i) => lines[i]?.type, reverse, TAB_TYPE_CYCLE, transformLineForType, { insert: fresh.next, at: fresh.caret });
    };
  });

  // A command from the search (case, duplicate, wrap, note) acts on the selection the textarea kept while the search was open.
  const runCommand = (action: SelectionAction) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const edit = applySelectionAction(content, ta.selectionStart, ta.selectionEnd, action);
    if (!edit) { toast(action === 'upper' || action === 'lower' ? 'Select some words first.' : 'Put the caret on a line with words first.', 'info'); return; }
    stopUndoCapturing();
    setContent(edit.next);
    setTimeout(() => { const t = textareaRef.current; if (!t) return; t.focus(); t.setSelectionRange(edit.start, edit.end); }, 0);
  };
  const runCommandRef = useRef(runCommand);
  useEffect(() => { runCommandRef.current = runCommand; });
  useEffect(() => {
    const heard = (e: Event) => { const a = (e as CustomEvent<{ action?: SelectionAction }>).detail?.action; if (a) runCommandRef.current(a); };
    window.addEventListener(EDITOR_COMMAND_EVENT, heard);
    return () => window.removeEventListener(EDITOR_COMMAND_EVENT, heard);
  }, []);

  return { acceptAutocomplete, handleEditorKeyDown, handleEditorChange, handleCopyChange };
}
