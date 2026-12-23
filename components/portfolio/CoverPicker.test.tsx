// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

// Modal asks the phone layout (keyboard fit); jsdom has no matchMedia, so give it the desktop answer.
window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false, onchange: null })) as unknown as typeof window.matchMedia;

interface Row {
  id: string; title: string; storage_path: string | null; external_url: string | null;
  shared: boolean; lifecycle: string; hidden_at: string | null; created_at: string;
  project_title: string | null; project_visibility: string | null;
}
let rows: Row[] = [];
let loadError: Error | null = null;
const list = vi.fn(async () => { if (loadError) throw loadError; return rows; });
const sign = vi.fn(async (paths: string[]) => Object.fromEntries(paths.map((p) => [p, `https://signed.example.com/${p}`])));
vi.mock('@/lib/supabase/media', () => ({
  listOwnCoverImages: (...a: unknown[]) => list(...(a as [])),
  signedThumbUrls: (...a: unknown[]) => sign(...(a as [string[]])),
}));
import { CoverField, CoverPicker } from './CoverPicker';

const row = (patch: Partial<Row>): Row => ({
  id: 'm1', title: 'Harbour still', storage_path: null, external_url: null,
  shared: false, lifecycle: 'working', hidden_at: null, created_at: '2026-12-01T00:00:00Z',
  project_title: 'Pier Film', project_visibility: 'private', ...patch,
});

afterEach(() => { cleanup(); vi.clearAllMocks(); rows = []; loadError = null; });

describe('CoverPicker', () => {
  it('picks a linked https image as-is, in one click, and closes', async () => {
    rows = [row({ external_url: 'https://images.example.com/harbour.jpg' })];
    const onPick = vi.fn(); const onClose = vi.fn();
    render(<CoverPicker userId="u1" title="My Short" onPick={onPick} onClose={onClose} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Use Harbour still as the cover for My Short' }));
    expect(onPick).toHaveBeenCalledWith('https://images.example.com/harbour.jpg');
    expect(onClose).toHaveBeenCalled();
    expect(list).toHaveBeenCalledWith('u1');
  });

  it('picks a published upload by its stable /m/ address and thumbs it with a signed url', async () => {
    rows = [row({ id: 'abc', storage_path: 'pier/still.jpg', shared: true, project_visibility: 'link' })];
    const onPick = vi.fn();
    render(<CoverPicker userId="u1" title="My Short" onPick={onPick} onClose={vi.fn()} />);
    const tile = await screen.findByRole('button', { name: 'Use Harbour still as the cover for My Short' });
    await waitFor(() => expect(tile.querySelector('img')?.getAttribute('src')).toBe('https://signed.example.com/pier/still.jpg'));
    fireEvent.click(tile);
    expect(onPick).toHaveBeenCalledWith(`${window.location.origin}/m/abc`);
  });

  it('shows unpublishable images disabled, each with its plain reason', async () => {
    rows = [
      row({ id: 'a', title: 'Unpublished still', storage_path: 'pier/a.jpg', project_visibility: 'public' }),
      row({ id: 'b', title: 'Private still', storage_path: 'pier/b.jpg', shared: true, project_visibility: 'private' }),
      row({ id: 'c', title: 'Archived still', external_url: 'https://images.example.com/c.jpg', lifecycle: 'archived' }),
    ];
    const onPick = vi.fn();
    render(<CoverPicker userId="u1" title="My Short" onPick={onPick} onClose={vi.fn()} />);
    const unpublished = await screen.findByRole('button', { name: /Unpublished still cannot be a cover yet/ });
    expect((unpublished as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Include in share link/)).toBeTruthy();
    expect((screen.getByRole('button', { name: /Private still cannot be a cover yet/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/link-only or public/)).toBeTruthy();
    expect((screen.getByRole('button', { name: /Archived still cannot be a cover yet/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(unpublished);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('marks the current cover', async () => {
    rows = [row({ external_url: 'https://images.example.com/harbour.jpg' })];
    render(<CoverPicker userId="u1" title="My Short" currentUrl="https://images.example.com/harbour.jpg" onPick={vi.fn()} onClose={vi.fn()} />);
    expect(await screen.findByText('Current cover')).toBeTruthy();
  });

  it('points at the Library when there are no images yet', async () => {
    rows = [];
    render(<CoverPicker userId="u1" title="My Short" onPick={vi.fn()} onClose={vi.fn()} />);
    expect(await screen.findByText('No images in your Library yet')).toBeTruthy();
    expect(screen.getByText(/Studio Library/)).toBeTruthy();
  });

  it('says so when the Library cannot be loaded, and can retry', async () => {
    loadError = new Error('network down');
    render(<CoverPicker userId="u1" title="My Short" onPick={vi.fn()} onClose={vi.fn()} />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    loadError = null;
    rows = [row({ external_url: 'https://images.example.com/harbour.jpg' })];
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Use Harbour still as the cover for My Short' })).toBeTruthy();
  });
});

describe('CoverField', () => {
  it('the whole thumbnail opens the picker; Remove only shows with a cover', async () => {
    rows = [row({ external_url: 'https://images.example.com/harbour.jpg' })];
    const onPick = vi.fn(); const onRemove = vi.fn();
    const { rerender } = render(<CoverField userId="u1" title="My Short" coverUrl={null} onPick={onPick} onRemove={onRemove} />);
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Choose a cover for My Short from your Library$/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Use Harbour still as the cover for My Short' }));
    expect(onPick).toHaveBeenCalledWith('https://images.example.com/harbour.jpg');
    // Picking closes the dialog.
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    rerender(<CoverField userId="u1" title="My Short" coverUrl="https://images.example.com/harbour.jpg" onPick={onPick} onRemove={onRemove} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onRemove).toHaveBeenCalled();
  });
});
