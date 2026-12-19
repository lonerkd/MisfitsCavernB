// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NearestHelp } from './NearestHelp';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const hospital = { kind: 'hospital', name: 'Foothills Medical Centre', address: '1403 29 St NW, Calgary', phone: '+1 403 944 1110', km: 3.2, emergency: true };
const police = { kind: 'police', name: 'District 2', address: null, phone: '+1 403 266 1234', km: 1.1, emergency: null };

describe('NearestHelp', () => {
  it('fills nothing until a suggestion is picked, then hands over only what the map has', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ hospital, police }))));
    const onUse = vi.fn();
    render(<NearestHelp place="PIER 9" latitude={51.04} longitude={-114.07} onUse={onUse} />);
    fireEvent.click(screen.getByRole('button', { name: /Find the nearest hospital and police/ }));
    expect(await screen.findByText(/Hospital with emergency: Foothills Medical Centre/)).toBeTruthy();
    expect(onUse).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Use this hospital' }));
    expect(onUse).toHaveBeenCalledWith({ hospital_name: 'Foothills Medical Centre', hospital_address: '1403 29 St NW, Calgary', hospital_phone: '+1 403 944 1110' });
    fireEvent.click(screen.getByRole('button', { name: 'Use this station' }));
    expect(onUse).toHaveBeenLastCalledWith({ police_phone: 'District 2 · +1 403 266 1234' });
    expect(screen.getByText(/Call to confirm before the day/)).toBeTruthy();
  });
  it('says when the map has nothing nearby, and when the lookup fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ hospital: null, police: null }))));
    render(<NearestHelp place="RANCH" latitude={50} longitude={-112} onUse={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Find the nearest/ }));
    expect(await screen.findByText(/No hospital on the map within 25 km of RANCH/)).toBeTruthy();
    cleanup();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'The map service is busy. Try again in a minute.' }), { status: 502 })));
    render(<NearestHelp place="RANCH" latitude={50} longitude={-112} onUse={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Find the nearest/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/busy/);
  });
});
