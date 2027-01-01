// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { EDITOR_COMMANDS, EDITOR_COMMAND_EVENT, sendEditorCommand } from './editor-commands';

describe('editor commands in the search', () => {
  it('offers case, duplicate, parentheses and note, each with a distinct id and action', () => {
    expect(EDITOR_COMMANDS.map((c) => c.action).sort()).toEqual(['duplicate-line', 'lower', 'note', 'parens', 'upper']);
    expect(new Set(EDITOR_COMMANDS.map((c) => c.id)).size).toBe(EDITOR_COMMANDS.length);
  });
  it('sends the action as a window event the editor hears', () => {
    const heard = vi.fn();
    const on = (e: Event) => heard((e as CustomEvent).detail);
    window.addEventListener(EDITOR_COMMAND_EVENT, on);
    sendEditorCommand('note');
    window.removeEventListener(EDITOR_COMMAND_EVENT, on);
    expect(heard).toHaveBeenCalledWith({ action: 'note' });
  });
});
