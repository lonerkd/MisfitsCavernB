// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('./ShareScriptButton', () => ({ ShareScriptButton: () => null }));
vi.mock('@/lib/scriptos/storage', () => ({ saveScript: vi.fn(async () => {}) }));

import { EditorHeader } from './EditorHeader';
import type { EditorCtx } from './editorCtx';

afterEach(cleanup);

function ctx(over: Record<string, unknown> = {}): EditorCtx {
  return {
    tools: { revisions: true },
    openFind: vi.fn(), openNotes: vi.fn(),
    activeProject: null, activeView: 'preview',
    currentScript: { title: 'The Pier' },
    handleExport: vi.fn(), handleLockRevision: vi.fn(), handleNormalize: vi.fn(),
    handleSave: vi.fn(), revisionMode: false, saving: false, sessionWordsWritten: 0,
    setActiveView: vi.fn(), setCurrentScript: vi.fn(), setFocusMode: vi.fn(),
    setRevisionMode: vi.fn(), setShowCharBible: vi.fn(), setShowFormatMenu: vi.fn(),
    setShowRightSidebar: vi.fn(), setShowSidebar: vi.fn(), showFormatMenu: false,
    showRightSidebar: false, showSidebar: true, toggleDualDialogue: vi.fn(),
    ...over,
  } as unknown as EditorCtx;
}

describe('EditorHeader chrome languages (S3)', () => {
  it('view navigation is a tablist, Preview first and selected on landing', () => {
    render(<EditorHeader ctx={ctx()} />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent?.trim())).toEqual(['Preview', 'Write', 'Board', 'Outline']);
    expect(screen.getByRole('tab', { name: /Preview/ }).getAttribute('aria-selected')).toBe('true');
  });

  it('switching view reports the tab value', () => {
    const c = ctx();
    render(<EditorHeader ctx={c} />);
    fireEvent.click(screen.getByRole('tab', { name: /Write/ }));
    expect(c.setActiveView).toHaveBeenCalledWith('write');
  });

  it('revision mode is the disc, state in words', () => {
    const c = ctx();
    render(<EditorHeader ctx={c} />);
    const sw = screen.getByRole('switch', { name: 'Revision mode' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(sw.textContent).toContain('Draft Mode');
    fireEvent.click(sw);
    expect(c.setRevisionMode).toHaveBeenCalledWith(true);
  });
});

describe('EditorHeader bar: the tools used all the time, the rest under More', () => {
  it('keeps Find, Note, the tools panel and More on the bar', () => {
    render(<EditorHeader ctx={ctx()} />);
    for (const name of ['Find & replace', 'Add a note', 'Show the tools panel', 'More tools']) expect(screen.getByRole('button', { name })).toBeTruthy();
    for (const name of ['Character Bible', 'Character bible', 'Focus Mode', 'Dual Dialogue', 'Lock Revision', 'Shortcuts']) expect(screen.queryByRole('button', { name })).toBeNull();
  });

  it('More opens a menu whose rows run the tool and close it', () => {
    const c = ctx();
    render(<EditorHeader ctx={c} />);
    const more = screen.getByRole('button', { name: 'More tools' });
    fireEvent.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    const rows = screen.getAllByRole('menuitem').map((r) => r.textContent?.trim());
    expect(rows).toEqual(['Character bible', 'Dual dialogue', 'Focus mode', 'Lock this revision', 'Keyboard shortcuts']);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Character bible' }));
    expect(c.setShowCharBible).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('menu', { name: 'More tools' })).toBeNull();
  });

  it('leaves Lock out of More when revisions are not on yet, and Escape closes it', () => {
    render(<EditorHeader ctx={ctx({ tools: { revisions: false } })} />);
    fireEvent.click(screen.getByRole('button', { name: 'More tools' }));
    expect(screen.queryByRole('menuitem', { name: 'Lock this revision' })).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu', { name: 'More tools' })).toBeNull();
  });
});
