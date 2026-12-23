// @vitest-environment jsdom
// Share zones (Caps deeper tool-internal slice): hovering a visibility
// option, the share-link box or a lookbook row publishes controls that call
// the same handlers as the row's own buttons — setVisibility, copy, and the
// lookbook toggle's setShared.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const state = vi.hoisted(() => ({ visibility: 'team' as string }));
const updateVisibility = vi.hoisted(() => vi.fn(async () => {}));
const updateMedia = vi.hoisted(() => vi.fn(async (id: string, patch: { shared: boolean }) => ({ id, ...patch })));

vi.mock('../StudioContext', () => ({
  useStudio: () => ({
    project: { id: 'p1', visibility: state.visibility, share_token: 'tok123', project_type: 'Film' },
    isOwner: true,
    media: {
      rows: [{ id: 'm1', title: 'Poster', shared: false, kind: 'image', storage_path: null, lifecycle: 'active' }],
      upsertLocal: vi.fn(),
    },
    scenesByMedia: new Map(),
    goTo: vi.fn(),
  }),
}));
vi.mock('@/components/guides/ToolGuidance', () => ({ ToolGuidance: () => null }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/os', () => ({ refreshActiveProject: vi.fn(async () => {}) }));
vi.mock('@/lib/supabase/projects', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/supabase/projects')>()),
  updateProjectVisibility: updateVisibility,
}));
vi.mock('@/lib/studio', () => ({
  studio: { updateMedia },
  useSignedUrls: () => new Map(),
  mediaSrc: () => null,
}));
vi.mock('./CaseStudyConsent', () => ({ CaseStudyConsent: () => null }));
vi.mock('./ReviewPanel', () => ({ ReviewPanel: () => null }));
vi.mock('@/components/ad/DeliverablesPanel', () => ({ DeliverablesPanel: () => null }));
vi.mock('@/components/ad/BrandKitPanel', () => ({ BrandKitPanel: () => null }));
vi.mock('@/components/progress/LockedTool', () => ({ useProgressContext: () => null }));
vi.mock('../TabHeader', () => ({ TabHeader: ({ title }: { title: string }) => <h2>{title}</h2> }));
vi.mock('../media/MediaThumb', () => ({ MediaThumbVisual: () => null }));

import { PillProvider, usePill } from '@/lib/os/PillContext';
import { ShareTab } from './ShareTab';

/** The deck, reduced to buttons: what the digits would press right now. */
function Probe() {
  const { activeDescriptor, contextSource } = usePill();
  return (
    <div>
      <output data-testid="probe">{contextSource}:{activeDescriptor?.title ?? 'none'}</output>
      {(activeDescriptor?.actions ?? []).map((a) => (
        <button key={a.id} type="button" data-testid={`zone-${a.id}`} onClick={a.onClick}>{a.slot}:{a.label}</button>
      ))}
      {(activeDescriptor?.toggles ?? []).map((t) => (
        <button key={t.id} type="button" data-testid={`zone-${t.id}`} onClick={t.onToggle}>{t.active ? 'on' : 'off'}:{t.label}</button>
      ))}
    </div>
  );
}

const renderShare = () => render(<PillProvider><Probe /><ShareTab /></PillProvider>);

afterEach(() => { cleanup(); vi.clearAllMocks(); state.visibility = 'team'; });

describe('ShareTab zones', () => {
  it('hovering a visibility option offers set-visibility on the share slot, firing the option handler', async () => {
    renderShare();
    const option = screen.getByRole('radio', { name: /Anyone with the link/ });
    fireEvent.mouseEnter(option);
    expect(screen.getByTestId('probe').textContent).toBe('hover:Anyone with the link');
    fireEvent.click(screen.getByTestId('zone-set-visibility-link'));
    await waitFor(() => expect(updateVisibility).toHaveBeenCalledWith('p1', 'link'));
    fireEvent.mouseLeave(option);
    expect(screen.getByTestId('probe').textContent).toBe('page:none');
  });

  it('the current visibility offers no action — the digit never re-sets what already is', () => {
    renderShare();
    fireEvent.mouseEnter(screen.getByRole('radio', { name: /^Team/ }));
    expect(screen.getByTestId('probe').textContent).toBe('hover:Team');
    expect(screen.queryByTestId('zone-set-visibility-team')).toBeNull();
  });

  it('hovering a lookbook row offers its toggle, firing the row toggle handler', async () => {
    renderShare();
    const row = screen.getByText('Poster').parentElement!.parentElement!;
    fireEvent.mouseEnter(row);
    expect(screen.getByTestId('probe').textContent).toBe('hover:Poster');
    fireEvent.click(screen.getByTestId('zone-lookbook-m1'));
    await waitFor(() => expect(updateMedia).toHaveBeenCalledWith('m1', { shared: true }));
  });

  it('hovering the live share-link box offers copy on the share slot', async () => {
    state.visibility = 'link';
    const writeText = vi.fn(async () => {});
    Object.assign(navigator, { clipboard: { writeText } });
    renderShare();
    const box = screen.getByLabelText('Share link').parentElement!;
    fireEvent.mouseEnter(box);
    expect(screen.getByTestId('probe').textContent).toBe('hover:Share link');
    fireEvent.click(screen.getByTestId('zone-copy-share-link'));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/shared/tok123')));
    expect(screen.getByTestId('zone-preview-share-link').textContent).toContain('open:');
  });
});
