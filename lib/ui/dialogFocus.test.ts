// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { focusDialogOnOpen } from './dialogFocus';

describe('focusDialogOnOpen', () => {
  it('focuses the dialog itself, never its close button (the Capture X ring)', () => {
    const dialog = document.createElement('div');
    dialog.tabIndex = -1;
    dialog.innerHTML = '<button aria-label="Close">x</button><button>Note</button>';
    document.body.append(dialog);
    focusDialogOnOpen(dialog);
    expect(document.activeElement).toBe(dialog);
    dialog.remove();
  });

  it('a deliberately marked field still takes focus (typing is the point)', () => {
    const dialog = document.createElement('div');
    dialog.tabIndex = -1;
    dialog.innerHTML = '<button aria-label="Close">x</button><input data-autofocus aria-label="Link" />';
    document.body.append(dialog);
    focusDialogOnOpen(dialog);
    expect(document.activeElement).toBe(dialog.querySelector('input'));
    dialog.remove();
  });

  it('no dialog, no throw', () => {
    expect(() => focusDialogOnOpen(null)).not.toThrow();
  });
});
