// Commands on the selection or the caret's line, offered in the search while the script editor is open (owner, 2027-01-01:
// case, duplicate, wrap in parentheses, "make this a note", in the search only). The search sends one as a window event; the
// editor, which owns the textarea, runs it with `applySelectionAction`.
import type { SelectionAction } from './selection';

export const EDITOR_COMMAND_EVENT = 'mc-editor-command';

export interface EditorCommand { id: string; action: SelectionAction; label: string; hint: string; keywords: string }

export const EDITOR_COMMANDS: readonly EditorCommand[] = [
  { id: 'ed-upper', action: 'upper', label: 'Make the selection UPPERCASE', hint: 'Alt U', keywords: 'case capitals caps selection' },
  { id: 'ed-lower', action: 'lower', label: 'Make the selection lowercase', hint: 'Alt L', keywords: 'case small selection' },
  { id: 'ed-duplicate', action: 'duplicate-line', label: 'Duplicate this line', hint: 'Alt D', keywords: 'copy line selection repeat' },
  { id: 'ed-parens', action: 'parens', label: 'Wrap in parentheses', hint: 'The selection, or this line', keywords: 'parenthetical brackets wrap' },
  { id: 'ed-note', action: 'note', label: 'Make this a note', hint: 'The selection, or this line', keywords: 'note [[ wrap comment' },
];

export function sendEditorCommand(action: SelectionAction): void {
  window.dispatchEvent(new CustomEvent(EDITOR_COMMAND_EVENT, { detail: { action } }));
}
