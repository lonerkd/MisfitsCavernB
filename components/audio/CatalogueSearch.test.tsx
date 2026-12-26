// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const track = { id: 't1', title: 'Night Drive', artist: 'Ada', album: null, artwork: null, previewUrl: null, pageUrl: 'https://music.apple.com/x/1', durationMs: 180000, source: 'apple' as const };
vi.mock('@/lib/music/catalogue', () => ({ searchCatalogue: async () => ({ tracks: [track], source: 'apple', unavailable: false }), spotifySearchLink: () => 'https://open.spotify.com/search/x' }));

import { CatalogueSearch } from './CatalogueSearch';
afterEach(cleanup);

async function search() {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'night' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  await screen.findByText('Night Drive');
}

describe('CatalogueSearch save', () => {
  it('offers Save only when the person may add to the project, and marks the song Saved', async () => {
    const onSave = vi.fn(async () => true);
    const { unmount } = render(<CatalogueSearch />);
    await search();
    expect(screen.queryByRole('button', { name: /Save Night Drive/ })).toBeNull();
    unmount();
    render(<CatalogueSearch onSave={onSave} />);
    await search();
    fireEvent.click(screen.getByRole('button', { name: 'Save Night Drive to the project' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save Night Drive to the project' }).textContent).toBe('Saved'));
    expect(onSave).toHaveBeenCalledWith(track);
  });
  it('stays Save when the save fails', async () => {
    render(<CatalogueSearch onSave={async () => false} />);
    await search();
    fireEvent.click(screen.getByRole('button', { name: 'Save Night Drive to the project' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save Night Drive to the project' }).textContent).toBe('Save'));
  });
});
