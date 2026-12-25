// @vitest-environment jsdom
// Comms, Gear and Claims fill the link columns their records already have (3.79).
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const save = vi.hoisted(() => vi.fn(async () => true));
const records = vi.hoisted(() => ({ wraps: [] as unknown[] }));
vi.mock('./useSettingsList', () => ({
  useSettingsList: (key: string) => {
    const items = key === 'wraps' ? records.wraps : [];
    return { items, shown: items, save, remove: vi.fn(), canWrite: true, readOnlyReason: '' };
  },
}));
vi.mock('../StudioContext', () => ({ useStudio: () => ({ project: { id: 'p1', creator_id: 'u1', settings: null } }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('./RecordLinks', () => ({
  useLinkTargets: () => ({
    people: [{ id: 'u2', label: 'sam' }], personById: new Map([['u2', { id: 'u2', label: 'sam' }]]),
    vendors: [{ id: 'v1', label: 'North Rentals' }], vendorById: new Map([['v1', { id: 'v1', label: 'North Rentals' }]]),
  }),
}));
vi.mock('@/lib/studio', () => ({
  useProjectCrew: () => ({ rows: [], failed: false, reload: vi.fn() }),
  useShootDays: () => ({ rows: [{ id: 'd1', shoot_date: '2026-03-02' }] }),
}));
vi.mock('./useProjectCrew', () => ({ useProjectCrew: () => ({ rows: [], failed: false, reload: vi.fn() }) }));
vi.mock('@/lib/roles/capabilities', () => ({ useMyCapabilities: () => ({ loading: false, can: () => true }) }));
vi.mock('./GearFromReports', () => ({ GearFromReports: () => null }));

import { CommsView } from './CommsView';
import { GearView } from './GearView';
import { ClaimsView } from './ClaimsView';
import { ClaimsFromWraps } from './ClaimsFromWraps';

afterEach(() => { cleanup(); save.mockClear(); records.wraps = []; });
const saved = () => (save.mock.calls[0] as unknown as [Array<Record<string, unknown>>])[0].at(-1)!;
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('record tools link what they name', () => {
  it('a comm to a crew member links the person', async () => {
    render(<CommsView />);
    type('To', 'Sam'); type('Subject', 'Call time');
    expect(screen.getByRole('status').textContent).toBe('Linked to sam');
    fireEvent.click(screen.getByRole('button', { name: /Log/ }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(saved()).toMatchObject({ person_id: 'u2', vendor_id: null });
  });

  it('gear owned by a vendor links the vendor, and an unknown owner links nothing', async () => {
    render(<GearView />);
    type('Item', 'Dolly'); type('Owner', 'north rentals');
    fireEvent.click(screen.getByRole('button', { name: /^Add$/ }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(saved()).toMatchObject({ vendor_id: 'v1', person_id: null });
    save.mockClear();
    type('Item', 'Tripod'); type('Owner', 'a friend');
    fireEvent.click(screen.getByRole('button', { name: /^Add$/ }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(saved()).toMatchObject({ vendor_id: null, person_id: null });
  });

  it('a claim dated on a shoot day links the day', async () => {
    render(<ClaimsView />);
    type('Incident', 'Dropped lens'); type('Date', '2026-03-02');
    fireEvent.click(screen.getByRole('button', { name: /Log claim/ }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(saved()).toMatchObject({ shoot_day_id: 'd1' });
  });

  it('a claim made from a wrap report keeps the wrap’s day', async () => {
    records.wraps = [{ id: 'w1', date: '2026-03-02', dayNumber: 1, incidents: 'Broken stand', shoot_day_id: 'd9' }];
    render(<ClaimsFromWraps items={[]} save={save} />);
    fireEvent.click(screen.getByRole('button', { name: /^Add$/ }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(saved()).toMatchObject({ shoot_day_id: 'd9' });
  });
});
