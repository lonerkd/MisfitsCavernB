// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('./ShareScriptButton', () => ({ ShareScriptButton: () => null }));
vi.mock('@/components/editor/SyncStatusChip', () => ({ DocSyncTag: ({ id }: { id: string }) => <span>{`sync:${id}`}</span> }));
vi.mock('@/lib/scriptos/storage', () => ({ saveScript: vi.fn(async () => {}), listScriptChoices: vi.fn(async () => [{ id: 's9', title: 'The Pier', updatedAt: '2026-12-12T00:00:00Z', format: 'feature' }]) }));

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
    projects: [], scriptChoices: [], notesCount: 0, syncPending: false,
    onOpenScript: vi.fn(), onSwitchProject: vi.fn(), onCreateScript: vi.fn(),
    onImportScript: vi.fn(), onTitlePage: vi.fn(), templateChoices: [],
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

  it('labels every primary verb — no bare mystery icons', () => {
    render(<EditorHeader ctx={ctx({ notesCount: 3 })} />);
    for (const name of [/Find and replace/, /Notes, 3/, /Characters/, /Show tools panel/, /More editor actions/, /Scenes|Hide scenes panel/]) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
    expect(screen.queryByRole('button', { name: 'Tools Panel' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Character Bible' })).toBeNull();
  });

  it('equal project/script titles print once, both levels labelled (the pier pier)', () => {
    render(<EditorHeader ctx={ctx({
      projects: [{ id: 'p1', title: 'The Pier', accent_color: '#e8431a' }],
      activeProject: { id: 'p1', title: 'The Pier' },
      currentScript: { id: 's1', title: 'The Pier', project_id: 'p1' },
    })} />);
    expect(screen.getByRole('button', { name: /Project: The Pier/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Script: The Pier/ })).toBeTruthy();
    // The name itself appears once in the identity line.
    expect(screen.getAllByText('The Pier')).toHaveLength(1);
  });

  it('unequal titles show Project › Script; a loose script says NO PROJECT and never borrows the session project', () => {
    const { rerender } = render(<EditorHeader ctx={ctx({
      projects: [{ id: 'p1', title: 'The Pier' }],
      currentScript: { id: 's1', title: 'Ep. 3 — Cold Open', project_id: 'p1' },
    })} />);
    expect(screen.getByText(/Ep\. 3 — Cold Open/)).toBeTruthy();
    rerender(<EditorHeader ctx={ctx({
      projects: [{ id: 'p1', title: 'The Pier' }],
      activeProject: { id: 'p1', title: 'The Pier' },
      currentScript: { id: 's2', title: 'Loose draft', project_id: null },
    })} />);
    expect(screen.getByRole('button', { name: /No project/ })).toBeTruthy();
    expect(screen.queryByText('The Pier')).toBeNull();
  });

  it('both pickers open with distinct contents and consequences', async () => {
    const c = ctx({
      projects: [{ id: 'p1', title: 'The Pier' }, { id: 'p2', title: 'Other Film' }],
      currentScript: { id: 's1', title: 'The Pier', project_id: 'p1' },
      scriptChoices: [
        { id: 's1', title: 'The Pier', format: 'feature', updatedAt: '2026-12-12T00:00:00Z' },
        { id: 's2', title: 'Untitled Script', format: 'short', updatedAt: '2026-12-11T00:00:00Z' },
      ],
      templateChoices: [{ key: 'feature', label: 'Feature', description: 'FADE IN, opening scenes', content: 'FADE IN:' }],
    });
    render(<EditorHeader ctx={c} />);
    fireEvent.click(screen.getByRole('button', { name: /Script: The Pier/ }));
    expect(screen.getByRole('menu', { name: 'Switch script' })).toBeTruthy();
    expect(screen.getByText(/Scripts in The Pier/)).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: /Untitled Script/ }));
    expect(c.onOpenScript).toHaveBeenCalledWith('s2');

    fireEvent.click(screen.getByRole('button', { name: /Project: The Pier/ }));
    expect(screen.getByRole('menu', { name: 'Switch project' })).toBeTruthy();
    expect((await screen.findAllByText(/→ The Pier/)).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('menuitem', { name: /Other Film/ }));
    expect(c.onSwitchProject).toHaveBeenCalledWith(expect.objectContaining({ id: 'p2' }));
  });

  it('the More overflow names the rare verbs with their consequences', () => {
    render(<EditorHeader ctx={ctx()} />);
    fireEvent.click(screen.getByRole('button', { name: 'More editor actions' }));
    for (const name of [/Dual dialogue/, /Focus mode/, /Lock revision/, /Title page/, /Keyboard shortcuts/]) {
      expect(screen.getByRole('menuitem', { name })).toBeTruthy();
    }
  });
});
