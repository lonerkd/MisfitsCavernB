// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetSearches } from '@/lib/references/fresh';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

// Find references, script-first: the project's script briefs each scene's
// five searches, and the buttons run them where they belong.
const SCRIPT = `INT. MAYA'S KITCHEN - NIGHT

Blood on the floor. Maya screams in the shadow.

MAYA
Who is there?
`;
const mocks = vi.hoisted(() => ({
  searchVideos: vi.fn(async () => ({
    results: [{ id: 'archive:nosferatu', title: 'Nosferatu', url: 'https://archive.org/details/nosferatu', thumbnail: null, source: 'Internet Archive', creator: 'Murnau', year: 1922 }],
    kind: 'films', provider: 'archive',
  })),
  searchReferences: vi.fn(async () => ({ results: [], totalPages: 0, page: 1 })),
  addLink: vi.fn(async () => ({ id: 'm1' })),
  updateMedia: vi.fn(async () => ({ id: 'm1' })),
}));
vi.mock('@/lib/supabase/audio', () => ({ getLatestScript: vi.fn(async () => ({ title: 'Night Shift', content: SCRIPT })) }));
vi.mock('@/lib/references/videos', async (orig) => ({ ...(await orig<typeof import('@/lib/references/videos')>()), searchVideos: mocks.searchVideos }));
vi.mock('@/lib/references/search', () => ({ searchReferences: mocks.searchReferences }));
vi.mock('@/lib/studio', () => ({ studio: { addLink: mocks.addLink, updateMedia: mocks.updateMedia } }));
vi.mock('@/lib/hooks/useSearchParam', () => ({ useSearchParam: () => null }));
vi.mock('@/lib/os/facts', () => ({ readAnswers: vi.fn(async () => ({ genre: ['horror'], tone: 'dark' })) }));

import { FindReferences } from './FindReferences';

afterEach(() => { cleanup(); vi.clearAllMocks(); forgetSearches(); });

describe('FindReferences from the script', () => {
  it('shows the scene, its mood and people, and the five searches with their exact words', async () => {
    render(<FindReferences projectId="p1" userId="u1" existingUrls={new Set()} onAdded={vi.fn()} />);
    expect(await screen.findByText('From your script')).toBeTruthy();
    expect(await screen.findByText(/1 scenes · mostly Dread/)).toBeTruthy();
    expect(screen.getAllByText(/MAYA/).length).toBeGreaterThan(0);
    const music = screen.getByRole('link', { name: /Music/ });
    expect(music.getAttribute('href')).toContain('section=sound');
    expect(decodeURIComponent(music.getAttribute('href') ?? '')).toContain('dark ambient drones eerie film score');
    expect(decodeURIComponent(music.getAttribute('href') ?? '')).not.toContain('maya');
    for (const name of [/Stills/, /Music videos/]) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
    // Clips and Films also name the manual modes; the brief's buttons carry their query as the title.
    expect(screen.getByTitle(/horror film low key kitchen/)).toBeTruthy();
    expect(screen.getByTitle(/film scene/)).toBeTruthy();
    expect(screen.getByText(/Dialogue and names never leave the page/)).toBeTruthy();
  });

  it('Films runs the scene search and a kept film lands with its source', async () => {
    const onAdded = vi.fn();
    render(<FindReferences projectId="p1" userId="u1" existingUrls={new Set()} onAdded={onAdded} />);
    fireEvent.click(await screen.findByTitle(/horror film low key kitchen/));
    expect(await screen.findByText('Nosferatu')).toBeTruthy();
    expect(mocks.searchVideos).toHaveBeenCalledWith(expect.stringContaining('horror film'), 'films', null);
    expect(screen.getByText(/from Internet Archive/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Keep/ }));
    expect(await screen.findByText(/In library/)).toBeTruthy();
    expect(mocks.addLink).toHaveBeenCalledWith('p1', 'u1', expect.objectContaining({ url: 'https://archive.org/details/nosferatu' }));
    expect(mocks.updateMedia).toHaveBeenCalledWith('m1', { notes: expect.stringContaining('Internet Archive') });
    expect(onAdded).toHaveBeenCalled();
  });

  it('a scene search chosen on References runs once when Find opens', async () => {
    render(<FindReferences projectId="p1" userId="u1" existingUrls={new Set()} onAdded={vi.fn()}
      initialSearch={{ kind: 'films', query: 'horror film kitchen night', scene: 1 }} />);
    expect(await screen.findByText('Nosferatu')).toBeTruthy();
    expect(mocks.searchVideos).toHaveBeenCalledTimes(1);
    expect(mocks.searchVideos).toHaveBeenCalledWith('horror film kitchen night', 'films', null);
    // The shared panel still leads Find, in the same words as References.
    expect(await screen.findByText('From your script')).toBeTruthy();
    expect(screen.getByText(/What you keep lands in References/)).toBeTruthy();
  });

  it('Stills runs the image search on the scene words', async () => {
    render(<FindReferences projectId="p1" userId="u1" existingUrls={new Set()} onAdded={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: /Stills/ }));
    expect(mocks.searchReferences).toHaveBeenCalledWith(expect.stringContaining('kitchen'), 1, undefined, 'stills');
    expect(mocks.searchReferences).toHaveBeenCalledWith(expect.not.stringContaining('maya'), 1, undefined, 'stills');
  });
});

describe('FindReferences, asked again', () => {
  it('the same video words a second time ask for the next page and leave out what was shown and what the project holds', async () => {
    mocks.searchVideos
      .mockResolvedValueOnce(({ results: [
        { id: 'a', title: 'Cellar scene', url: 'https://archive.org/details/a', thumbnail: null, source: 'Internet Archive', creator: null, year: null },
        { id: 'k', title: 'Kept clip', url: 'https://archive.org/details/kept', thumbnail: null, source: 'Internet Archive', creator: null, year: null },
      ], kind: 'films', provider: 'archive', next: '2' }) as never)
      .mockResolvedValueOnce(({ results: [
        { id: 'a', title: 'Cellar scene', url: 'https://archive.org/details/a', thumbnail: null, source: 'Internet Archive', creator: null, year: null },
        { id: 'b', title: 'Stairwell', url: 'https://archive.org/details/b', thumbnail: null, source: 'Internet Archive', creator: null, year: null },
      ], kind: 'films', provider: 'archive', next: null }) as never);
    render(<FindReferences projectId="p1" userId="u1" existingUrls={new Set(['https://archive.org/details/kept'])} onAdded={vi.fn()}
      initialSearch={{ kind: 'films', query: 'thriller film cellar', scene: 1 }} />);
    expect(await screen.findByText('Cellar scene')).toBeTruthy();
    expect(screen.queryByText('Kept clip')).toBeNull();
    // Find opened again on the same scene search.
    cleanup();
    render(<FindReferences projectId="p1" userId="u1" existingUrls={new Set(['https://archive.org/details/kept'])} onAdded={vi.fn()}
      initialSearch={{ kind: 'films', query: 'thriller film cellar', scene: 1 }} />);
    expect(await screen.findByText('Stairwell')).toBeTruthy();
    expect(screen.queryByText('Cellar scene')).toBeNull();
    expect(mocks.searchVideos).toHaveBeenLastCalledWith('thriller film cellar', 'films', '2');
  });
});
