// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
afterEach(cleanup);

vi.mock('@/lib/scriptos/storage', () => ({
  listScriptChoices: vi.fn(async (projectId: string) =>
    projectId === 'p2'
      ? [{ id: 's9', title: 'Ep. 3 — Cold Open', format: 'TV', updatedAt: '2026-12-01' }]
      : [{ id: 's1', title: 'Femme Fatale', format: 'Feature', updatedAt: '2026-12-12' }]),
}));

import { PhoneIdentitySheet } from './PhoneIdentitySheet';
import type { EditorCtx } from './editorCtx';

const ctx = (patch: Partial<EditorCtx> = {}): EditorCtx => ({
  currentScript: { id: 's1', title: 'Femme Fatale', project_id: 'p1' },
  projects: [
    { id: 'p1', title: 'Femme Fatale', accent_color: '#e8431a' },
    { id: 'p2', title: 'Other Film', accent_color: null },
  ],
  scriptChoices: [
    { id: 's1', title: 'Femme Fatale', format: 'Feature', updatedAt: '2026-12-12' },
    { id: 's2', title: 'Femme Fatale — alt ending', format: 'Feature', updatedAt: '2026-12-10' },
  ],
  saving: false, syncPending: false,
  onOpenScript: vi.fn(), onSwitchProject: vi.fn(), onCreateScript: vi.fn(),
  onImportScript: vi.fn(), onTitlePage: vi.fn(),
  templateChoices: [{ key: 'feature', label: 'Feature', description: 'FADE IN, 3 starter scenes', content: '' }],
  ...patch,
} as unknown as EditorCtx);

describe('PhoneIdentitySheet — PROJECT / SCRIPT / SCENES', () => {
  it('three labelled sections in hierarchy order, consequence on project rows, save state at head', async () => {
    const onClose = vi.fn();
    const c = ctx();
    render(<PhoneIdentitySheet ctx={c} scenes={<div>Scene list</div>} onClose={onClose} />);
    const headings = screen.getAllByRole('heading').map((h) => h.textContent);
    expect(headings).toEqual(['Project', 'Script in Femme Fatale', 'Scenes']);
    expect(screen.getByText('Saved')).toBeTruthy();
    // The script that will open is printed before the tap.
    await waitFor(() => expect(screen.getByText(/→ Ep\. 3 — Cold Open/)).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Other Film/ }));
    expect(onClose).toHaveBeenCalled();
    expect(c.onSwitchProject).toHaveBeenCalledWith(expect.objectContaining({ id: 'p2' }));
    expect(screen.getByText('Scene list')).toBeTruthy();
  });

  it('script rows switch and close; current script is checked and disabled; creation rows live here', () => {
    const onClose = vi.fn();
    const c = ctx();
    render(<PhoneIdentitySheet ctx={c} scenes={<div>Scene list</div>} onClose={onClose} />);
    const current = screen.getByRole('button', { name: /^Femme Fatale Feature/ });
    expect((current as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /alt ending/ }));
    expect(c.onOpenScript).toHaveBeenCalledWith('s2');
    expect(onClose).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'New script' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /From template: Feature/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Import/ })).toBeTruthy();
  });

  it('loose script: NO PROJECT heading, script section still named; rows are ≥48px targets', () => {
    const c = ctx({ currentScript: { id: 's1', title: 'Loose', project_id: null } } as Partial<EditorCtx>);
    render(<PhoneIdentitySheet ctx={c} scenes={<div>Scene list</div>} onClose={vi.fn()} />);
    expect(screen.getByRole('heading', { name: /No project/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Script in this workspace' })).toBeTruthy();
    const row = screen.getByRole('button', { name: 'New script' }) as HTMLElement;
    expect(row.style.minHeight).toBe('48px');
  });
});
