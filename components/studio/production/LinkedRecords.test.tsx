// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

// The one reader of what the role tools' records name (BACKLOG 3.79): every surface counts through this hook and these rows.
const rows = [
  { id: '1', kind: 'costumes', character_id: 'c1', location_id: null, person_id: null, shoot_day_id: 'd1', vendor_id: null, budget_item_id: null },
  { id: '2', kind: 'makeup', character_id: 'c1', location_id: null, person_id: null, shoot_day_id: null, vendor_id: null, budget_item_id: null },
  { id: '3', kind: 'wraps', character_id: null, location_id: null, person_id: null, shoot_day_id: 'd1', vendor_id: null, budget_item_id: null },
  { id: '4', kind: 'mediaOffloads', character_id: null, location_id: null, person_id: null, shoot_day_id: 'd1', vendor_id: null, budget_item_id: null },
];
let seen: { exclude: (r: (typeof rows)[number]) => boolean; copy?: string } | null = null;
vi.mock('@/lib/studio/live', () => ({
  useLiveRows: (opts: { exclude: (r: (typeof rows)[number]) => boolean; copy?: string }) => {
    seen = opts;
    return { rows: rows.filter((r) => !opts.exclude(r)), status: 'ready' };
  },
}));
const goTo = vi.fn();
vi.mock('../StudioContext', () => ({ useStudio: () => ({ project: { id: 'p1' }, goTo }) }));
let calls: Array<{ id: string; title: string; character_id: string | null }> = [];
let failCalls = false;
vi.mock('@/lib/supabase/jobs', () => ({ listOpenCastingCalls: async () => { if (failCalls) throw new Error('no'); return calls; } }));
vi.mock('@/lib/supabase/productionRecords', () => ({ listRecordLinkSummary: async () => rows }));

import { CastingCallLinks, LinkedRecords, useLinkedRecordCounts, useOpenCastingCalls, viewOfKind } from './LinkedRecords';

afterEach(() => { cleanup(); seen = null; calls = []; failCalls = false; goTo.mockClear(); });

describe('LinkedRecords', () => {
  it('counts each tool that names the row and opens that tool', () => {
    render(<LinkedRecords name="Ana" counts={[{ kind: 'safety', label: 'Safety', count: 2 }, { kind: 'risks', label: 'Risk register', count: 1 }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open Risk register: 1 record naming Ana' }));
    expect(goTo).toHaveBeenCalledWith('production', 'risk');
    expect(screen.getByRole('button', { name: 'Open Safety: 2 records naming Ana' }).textContent).toBe('Safety: 2');
  });

  it('shows nothing for a row no record names', () => {
    const { container } = render(<LinkedRecords name="Ana" counts={undefined} />);
    expect(container.firstChild).toBeNull();
  });

  it('sends a retired tool’s records to the view that took them over', () => {
    expect(viewOfKind('wraps')).toBe('reports');
    expect(viewOfKind('permits')).toBe('paperwork');
    expect(viewOfKind('purchaseOrders')).toBe('po');
    expect(viewOfKind('nonsense')).toBeNull();
  });
});

function Counts({ column, skip }: { column: 'character_id' | 'shoot_day_id'; skip?: string[] }) {
  const { byId } = useLinkedRecordCounts(column, skip ? { skipKinds: skip } : undefined);
  return <ul>{[...byId].map(([id, ks]) => <li key={id}>{id}: {ks.map((k) => `${k.label} ${k.count}`).join(', ')}</li>)}</ul>;
}

describe('useLinkedRecordCounts', () => {
  it('counts the records naming a character by id, by tool', () => {
    render(<Counts column="character_id" />);
    expect(screen.getByText('c1: Costumes 1, Makeup 1')).toBeTruthy();
    expect(seen?.copy).toBe('production_records-character_id');
  });

  it('leaves out the kinds a surface already shows in full, and names its offline copy for them', () => {
    render(<Counts column="shoot_day_id" skip={['wraps']} />);
    expect(screen.getByText('d1: Costumes 1, Media offloads 1')).toBeTruthy();
    expect(seen?.copy).toBe('production_records-shoot_day_id-wraps');
  });
});

function Calls() {
  const { byCharacter, failed } = useOpenCastingCalls('p1');
  if (failed) return <p>failed</p>;
  return <CastingCallLinks name="MAYA" calls={byCharacter.get('c1')} />;
}

describe('useOpenCastingCalls', () => {
  it('links each open casting call for the character to its posting', async () => {
    calls = [{ id: 'j1', title: 'MAYA lead', character_id: 'c1' }, { id: 'j2', title: 'JONAH', character_id: 'c2' }];
    render(<Calls />);
    const link = await screen.findByRole('link', { name: 'Open the casting call for MAYA: MAYA lead' });
    expect(link.getAttribute('href')).toBe('/jobs/j1');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('says when the board could not be read, rather than showing no calls', async () => {
    failCalls = true;
    render(<Calls />);
    await waitFor(() => expect(screen.getByText('failed')).toBeTruthy());
  });
});
