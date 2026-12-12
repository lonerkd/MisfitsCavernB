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
    currentScript: { title: 'Femme Fatale' },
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
