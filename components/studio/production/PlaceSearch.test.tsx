// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PlaceSearch } from './PlaceSearch';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const found = { id: 'p1', name: 'Central Library', address: '800 3 St SE, Calgary, AB', latitude: 51.0451, longitude: -114.0573 };

describe('PlaceSearch', () => {
  it('searches on submit (Enter) only, and a pick hands back the place', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ places: [found] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const onPick = vi.fn();
    render(<PlaceSearch name="LIBRARY" onPick={onPick} />);
    const box = screen.getByLabelText('Search a place or address');
    fireEvent.change(box, { target: { value: 'central library' } });
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.submit(box.closest('form') as HTMLFormElement);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/places?q=central%20library', { cache: 'no-store' }));
    fireEvent.click(await screen.findByRole('button', { name: /Central Library/ }));
    expect(onPick).toHaveBeenCalledWith(found);
    expect(screen.queryByRole('list')).toBeNull();
  });
  it('says so when the site has no place search, and when nothing is found', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'Place search isn’t set up on this site yet. Paste coordinates instead.' }), { status: 503 })));
    render(<PlaceSearch name="LIBRARY" onPick={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Search a place or address'), { target: { value: 'pier' } });
    fireEvent.click(screen.getByRole('button', { name: /^Search/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/isn’t set up/);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ places: [] }), { status: 200 })));
    fireEvent.click(screen.getByRole('button', { name: /^Search/ }));
    expect((await screen.findByRole('status')).textContent).toMatch(/No places found/);
  });
});
